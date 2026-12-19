import { Injectable } from '@nestjs/common'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  SessionClosedException,
  SessionNotFoundException,
  SessionRestaurantSuspendedException,
} from '../sessions/sessions.error'
import { buildBillVersion } from './bill-version.util'
import {
  BillChangedException,
  CheckoutDomainError,
  PaymentAccountUnavailableException,
  PaymentAlreadyExistsException,
  PaymentAmountLimitExceededException,
  PaymentQrAmountInvalidException,
  PaymentQrInvalidException,
  PaymentQrNotFoundException,
  PaymentQrRequiredException,
  PaymentQrTransferPendingException,
  ReconciliationNoteNotAllowedException,
  ReconciliationNoteRequiredException,
} from './checkout.error'
import type {
  BillItemType,
  ConfirmPaymentBodyType,
  PaymentAccountResType,
  PaymentAccountType,
  PaymentQrResType,
  PaymentQrType,
  PaymentTransferReportType,
  PaymentType,
  SessionBillType,
  SessionCloseResultType,
  UpdatePaymentAccountBodyType,
} from './checkout.model'
import {
  CheckoutRepository,
  type CheckoutCloseRecord,
  type CheckoutSessionRecord,
  type PaymentAccountRecord,
  type PaymentQrRecord,
  type PaymentRecord,
} from './checkout.repo'

const toBillItem = (item: CheckoutSessionRecord['orderItems'][number]): BillItemType => ({
  id: item.id,
  batchId: item.batchId,
  menuItemId: item.menuItemId,
  nameSnapshot: item.nameSnapshot,
  unitPriceVnd: item.unitPriceVnd,
  quantity: item.quantity,
  note: item.note,
  status: item.status,
  isUnserved: item.status !== 'SERVED',
  lineTotalVnd: item.unitPriceVnd * item.quantity,
  options: item.options.map((option) => ({
    id: option.id,
    optionId: option.optionId,
    optionNameSnapshot: option.optionNameSnapshot,
    sortOrder: option.sortOrder,
  })),
  createdAt: item.createdAt.toISOString(),
})

const toPaymentTransferReport = (qr: PaymentQrRecord): PaymentTransferReportType => ({
  qrId: qr.id,
  version: qr.version,
  amountVnd: qr.amountVnd,
  transferReportedAt: (qr.transferReportedAt as Date).toISOString(),
  invalidatedAt: qr.invalidatedAt?.toISOString() ?? null,
})

const toSessionBill = (session: CheckoutSessionRecord): SessionBillType => {
  const items = session.orderItems.map(toBillItem)
  const amountDueVnd = items.reduce((total, item) => total + item.lineTotalVnd, 0)
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)
  const unservedItemCount = items.filter((item) => item.isUnserved).reduce((total, item) => total + item.quantity, 0)
  const pendingTransferQr = session.status === 'OPEN' ? session.paymentQrs[0] : undefined

  return {
    sessionId: session.id,
    tableId: session.tableId,
    tableName: session.table.name,
    guestDisplayName: session.guestDisplayName,
    openedAt: session.openedAt.toISOString(),
    status: session.status,
    billVersion: buildBillVersion(session.orderItems),
    items,
    amountDueVnd,
    itemCount,
    unservedItemCount,
    pendingTransfer: pendingTransferQr ? toPaymentTransferReport(pendingTransferQr) : null,
  }
}

const toPayment = (payment: PaymentRecord): PaymentType => ({
  id: payment.id,
  sessionId: payment.sessionId,
  method: payment.method,
  amountDueVnd: payment.amountDueVnd,
  amountReceivedVnd: payment.amountReceivedVnd,
  reconciliation: payment.reconciliation,
  reconciliationNote: payment.reconciliationNote,
  confirmedAt: payment.confirmedAt.toISOString(),
  confirmedByName: payment.confirmedByMembership.user.displayName,
})

const toPaymentQr = (qr: PaymentQrRecord, paymentReference: string): PaymentQrType => ({
  id: qr.id,
  sessionId: qr.sessionId,
  paymentReference,
  version: qr.version,
  amountVnd: qr.amountVnd,
  payload: qr.payload,
  transferReportedAt: qr.transferReportedAt?.toISOString() ?? null,
  createdAt: qr.createdAt.toISOString(),
  invalidatedAt: qr.invalidatedAt?.toISOString() ?? null,
})

const toPaymentAccount = (account: PaymentAccountRecord): PaymentAccountType => ({
  bankBin: account.bankBin,
  accountNumber: account.accountNumber,
  accountHolderName: account.accountHolderName,
  isEnabled: account.isEnabled,
  updatedAt: account.updatedAt.toISOString(),
})

const toCloseResult = (
  result: CheckoutCloseRecord,
  closeReason: 'PAYMENT_CONFIRMED' | 'ABANDONED_UNPAID',
  amountDueVnd: number,
): SessionCloseResultType => ({
  sessionId: result.session.id,
  status: 'CLOSED',
  closeReason,
  closedAt: result.closedAt.toISOString(),
  closedByName: result.closedByName,
  amountDueVnd,
  amountReceivedVnd: result.payment?.amountReceivedVnd ?? null,
  payment: result.payment ? toPayment(result.payment) : null,
})

@Injectable()
export class CheckoutService {
  constructor(
    private readonly checkoutRepository: CheckoutRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async getBill(restaurantId: string, sessionId: string): Promise<SessionBillType> {
    const session = await this.checkoutRepository.findSessionBill(restaurantId, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    return toSessionBill(session)
  }

  async getPaymentAccount(restaurantId: string): Promise<PaymentAccountResType> {
    const account = await this.checkoutRepository.findPaymentAccount(restaurantId)
    return { account: account ? toPaymentAccount(account) : null }
  }

  async updatePaymentAccount(restaurantId: string, body: UpdatePaymentAccountBodyType): Promise<PaymentAccountResType> {
    try {
      const result = await this.checkoutRepository.upsertPaymentAccount(restaurantId, body)

      for (const qr of result.invalidatedQrs) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId,
          payload: {
            sessionId: qr.sessionId,
            qrId: qr.id,
            change: 'invalidated',
          },
        })
      }

      return { account: toPaymentAccount(result.account) }
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async getStaffPaymentQr(restaurantId: string, sessionId: string): Promise<PaymentQrResType> {
    const session = await this.checkoutRepository.findSessionWithActiveQr(restaurantId, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    const activeQr = session.paymentQrs[0]
    const reportedQr = await this.checkoutRepository.findLatestReportedQr(session.id)

    return {
      sessionId: session.id,
      paymentReference: session.paymentReference,
      qr: activeQr ? toPaymentQr(activeQr, session.paymentReference) : null,
      pendingTransfer: reportedQr ? toPaymentTransferReport(reportedQr) : null,
    }
  }

  async ensureStaffPaymentQr(restaurantId: string, sessionId: string): Promise<PaymentQrResType> {
    try {
      const result = await this.checkoutRepository.ensurePaymentQr({ restaurantId, sessionId })
      const qr = toPaymentQr(result.qr, result.paymentReference)

      if (result.created) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId,
          payload: {
            sessionId,
            qrId: qr.id,
            change: 'created',
          },
        })
      }

      return {
        sessionId,
        paymentReference: result.paymentReference,
        qr,
        pendingTransfer: result.qr.transferReportedAt ? toPaymentTransferReport(result.qr) : null,
      }
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async getGuestPaymentQr(sessionId: string): Promise<PaymentQrResType> {
    const session = await this.checkoutRepository.findSessionWithActiveQr(null, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    if (session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (session.status !== 'OPEN') {
      throw SessionClosedException
    }

    const activeQr = session.paymentQrs[0]
    const reportedQr = await this.checkoutRepository.findLatestReportedQr(session.id)

    return {
      sessionId: session.id,
      paymentReference: session.paymentReference,
      qr: activeQr ? toPaymentQr(activeQr, session.paymentReference) : null,
      pendingTransfer: reportedQr ? toPaymentTransferReport(reportedQr) : null,
    }
  }

  async reportGuestPaymentQrTransfer(sessionId: string, qrId: string): Promise<PaymentQrType> {
    try {
      const result = await this.checkoutRepository.reportGuestQrTransfer(sessionId, qrId)
      const qr = toPaymentQr(result.qr, result.paymentReference)

      if (result.changed) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: result.restaurantId,
          payload: {
            sessionId,
            qrId: qr.id,
            change: 'reported',
          },
        })
      }

      return qr
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async confirmPayment(
    user: AccessTokenPayload,
    sessionId: string,
    body: ConfirmPaymentBodyType,
  ): Promise<SessionCloseResultType> {
    const reconciliationNote = body.reconciliationNote?.trim() || null

    try {
      const result = await this.checkoutRepository.confirmPayment({
        restaurantId: user.restaurantId,
        sessionId,
        membershipId: user.membershipId,
        method: body.method,
        billVersion: body.billVersion,
        amountReceivedVnd: body.amountReceivedVnd,
        reconciliationNote,
      })
      const amountDueVnd = result.session.orderItems.reduce(
        (total, item) => total + item.unitPriceVnd * item.quantity,
        0,
      )
      const response = toCloseResult(result, 'PAYMENT_CONFIRMED', amountDueVnd)
      const payment = response.payment

      if (payment) {
        this.realtimeGateway.emitPaymentConfirmed({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: response.sessionId,
            paymentId: payment.id,
            method: payment.method,
            amountDueVnd: payment.amountDueVnd,
            amountReceivedVnd: payment.amountReceivedVnd,
            reconciliation: payment.reconciliation,
            confirmedAt: payment.confirmedAt,
          },
        })
      }

      this.realtimeGateway.emitSessionClosed({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          closeReason: response.closeReason,
          closedAt: response.closedAt,
        },
      })

      return response
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async abandonSession(user: AccessTokenPayload, sessionId: string): Promise<SessionCloseResultType> {
    try {
      const result = await this.checkoutRepository.abandonSession({
        restaurantId: user.restaurantId,
        sessionId,
        membershipId: user.membershipId,
      })
      const amountDueVnd = result.session.orderItems.reduce(
        (total, item) => total + item.unitPriceVnd * item.quantity,
        0,
      )
      const response = toCloseResult(result, 'ABANDONED_UNPAID', amountDueVnd)

      this.realtimeGateway.emitSessionClosed({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          closeReason: response.closeReason,
          closedAt: response.closedAt,
        },
      })

      return response
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof CheckoutDomainError) {
      switch (error.code) {
        case 'SESSION_NOT_FOUND':
          throw SessionNotFoundException
        case 'SESSION_CLOSED':
          throw SessionClosedException
        case 'RESTAURANT_SUSPENDED':
          throw SessionRestaurantSuspendedException
        case 'RECONCILIATION_NOTE_REQUIRED':
          throw ReconciliationNoteRequiredException
        case 'RECONCILIATION_NOTE_NOT_ALLOWED':
          throw ReconciliationNoteNotAllowedException
        case 'PAYMENT_ALREADY_EXISTS':
          throw PaymentAlreadyExistsException
        case 'PAYMENT_ACCOUNT_UNAVAILABLE':
          throw PaymentAccountUnavailableException
        case 'PAYMENT_QR_TRANSFER_PENDING':
          throw PaymentQrTransferPendingException
        case 'BILL_CHANGED':
          throw BillChangedException
        case 'PAYMENT_AMOUNT_LIMIT_EXCEEDED':
          throw PaymentAmountLimitExceededException
        case 'PAYMENT_QR_REQUIRED':
          throw PaymentQrRequiredException
        case 'PAYMENT_QR_INVALID':
          throw PaymentQrInvalidException
        case 'PAYMENT_QR_NOT_FOUND':
          throw PaymentQrNotFoundException
        case 'PAYMENT_QR_AMOUNT_INVALID':
          throw PaymentQrAmountInvalidException
      }
    }

    throw error
  }
}
