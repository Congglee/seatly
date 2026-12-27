import { Injectable } from '@nestjs/common'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  SessionClosedException,
  SessionNotFoundException,
  SessionRestaurantSuspendedException,
} from '../sessions/sessions.error'
import type { TabSettlementState } from '../../shared/payment/settlement'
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
  PaymentTabClosedException,
  PaymentTabNotFoundException,
  PaymentUnderReviewException,
  ReconciliationNoteNotAllowedException,
  ReconciliationNoteRequiredException,
} from './checkout.error'
import type {
  BillItemType,
  BillTabBillType,
  BillTabPaymentQrResType,
  BillTabPaymentQrType,
  BillTabPaymentType,
  ConfirmPaymentBodyType,
  PaymentAccountResType,
  PaymentAccountType,
  PaymentTransferReportType,
  UpdatePaymentAccountBodyType,
} from './checkout.model'
import {
  CheckoutRepository,
  type CheckoutCloseRecord,
  type CheckoutTabRecord,
  type PaymentAccountRecord,
  type PaymentQrRecord,
  type PaymentRecord,
} from './checkout.repo'

const toBillItem = (item: CheckoutTabRecord['orderItems'][number]): BillItemType => ({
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

const toBillTabBill = (tab: CheckoutTabRecord, settlement: TabSettlementState): BillTabBillType => {
  const items = tab.orderItems.map(toBillItem)
  const amountDueVnd = items.reduce((total, item) => total + item.lineTotalVnd, 0)
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)
  const unservedItemCount = items.filter((item) => item.isUnserved).reduce((total, item) => total + item.quantity, 0)
  const pendingTransferQr = tab.status === 'OPEN' && tab.session.status === 'OPEN' ? tab.paymentQrs[0] : undefined

  return {
    tabId: tab.id,
    sessionId: tab.sessionId,
    sessionStatus: tab.session.status,
    tableId: tab.session.table.id,
    tableName: tab.session.table.name,
    sessionDisplayName: tab.session.guestDisplayName,
    tabNumber: tab.number,
    tabLabel: tab.label,
    tabStatus: tab.status,
    openedAt: tab.openedAt.toISOString(),
    billVersion: buildBillVersion(tab.orderItems),
    items,
    amountDueVnd,
    itemCount,
    unservedItemCount,
    pendingTransfer: pendingTransferQr ? toPaymentTransferReport(pendingTransferQr) : null,
    settlementStatus: settlement.settlementStatus,
    orderingPaused: settlement.orderingPaused,
  }
}

const toTabPayment = (payment: PaymentRecord): BillTabPaymentType => ({
  id: payment.id,
  sessionId: payment.sessionId,
  tabId: payment.tabId,
  method: payment.method,
  amountDueVnd: payment.amountDueVnd,
  amountReceivedVnd: payment.amountReceivedVnd,
  reconciliation: payment.reconciliation,
  reconciliationNote: payment.reconciliationNote,
  confirmedAt: payment.confirmedAt.toISOString(),
  confirmedByName: payment.confirmedByMembership?.user.displayName ?? null,
  confirmationSource: payment.confirmationSource,
})

const toTabPaymentQr = (
  qr: PaymentQrRecord,
  sessionId: string,
  tabId: string,
  paymentReference: string,
): BillTabPaymentQrType => ({
  id: qr.id,
  sessionId,
  tabId,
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

const toCloseResult = (result: CheckoutCloseRecord) => {
  const amountDueVnd = result.tab.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

  return {
    tabId: result.tab.id,
    sessionId: result.tab.sessionId,
    sessionStatus: result.sessionStatus,
    tabStatus: 'CLOSED' as const,
    closeReason:
      result.tab.closeReason === 'ABANDONED_UNPAID' ? ('ABANDONED_UNPAID' as const) : ('PAYMENT_CONFIRMED' as const),
    closedAt: result.closedAt.toISOString(),
    closedByName: result.closedByName,
    closeSource: result.tab.closeSource ?? 'MANUAL',
    amountDueVnd,
    amountReceivedVnd: result.payment?.amountReceivedVnd ?? null,
    payment: result.payment ? toTabPayment(result.payment) : null,
  }
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly checkoutRepository: CheckoutRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async getTabBill(restaurantId: string, tabId: string): Promise<BillTabBillType> {
    const tab = await this.checkoutRepository.findTabBill(restaurantId, tabId)

    if (!tab) {
      throw PaymentTabNotFoundException
    }

    const settlement = await this.checkoutRepository.getSettlementState(tab.id)
    return toBillTabBill(tab, settlement)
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
            tabId: qr.tabId,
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

  async getStaffPaymentQr(restaurantId: string, tabId: string): Promise<BillTabPaymentQrResType> {
    const tab = await this.checkoutRepository.findTabWithActiveQr(restaurantId, tabId)

    if (!tab) {
      throw PaymentTabNotFoundException
    }

    const settlement = await this.checkoutRepository.getSettlementState(tab.id)
    const activeQr =
      settlement.settlementStatus === 'UNCONFIRMED' && tab.status === 'OPEN' && tab.session.status === 'OPEN'
        ? tab.paymentQrs[0]
        : undefined
    const reportedQr = await this.checkoutRepository.findLatestReportedQr(tab.id)
    const paymentReference = activeQr ? (activeQr.transferCode ?? tab.paymentReference) : null

    return {
      tabId: tab.id,
      sessionId: tab.sessionId,
      paymentReference,
      qr: activeQr ? toTabPaymentQr(activeQr, tab.sessionId, tab.id, paymentReference as string) : null,
      pendingTransfer: reportedQr ? toPaymentTransferReport(reportedQr) : null,
      settlementStatus: settlement.settlementStatus,
      orderingPaused: settlement.orderingPaused,
    }
  }

  async ensureStaffPaymentQr(restaurantId: string, tabId: string): Promise<BillTabPaymentQrResType> {
    try {
      const result = await this.checkoutRepository.ensurePaymentQr({ restaurantId, tabId })
      const qr = toTabPaymentQr(result.qr, result.qr.sessionId, result.qr.tabId, result.paymentReference)

      if (result.created) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId,
          payload: {
            sessionId: result.qr.sessionId,
            tabId: result.qr.tabId,
            qrId: qr.id,
            change: 'created',
          },
        })
      }

      const settlement = await this.checkoutRepository.getSettlementState(tabId)

      return {
        tabId,
        sessionId: result.qr.sessionId,
        paymentReference: result.paymentReference,
        qr,
        pendingTransfer: result.qr.transferReportedAt ? toPaymentTransferReport(result.qr) : null,
        settlementStatus: settlement.settlementStatus,
        orderingPaused: settlement.orderingPaused,
      }
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async getGuestPaymentQr(tabId: string): Promise<BillTabPaymentQrResType> {
    const tab = await this.checkoutRepository.findTabWithActiveQr(null, tabId)

    if (!tab) {
      throw PaymentTabNotFoundException
    }

    if (tab.session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (tab.session.status !== 'OPEN') {
      throw SessionClosedException
    }

    if (tab.status !== 'OPEN') {
      throw PaymentTabClosedException
    }

    const settlement = await this.checkoutRepository.getSettlementState(tab.id)
    const activeQr =
      settlement.settlementStatus === 'UNCONFIRMED' && tab.status === 'OPEN' && tab.session.status === 'OPEN'
        ? tab.paymentQrs[0]
        : undefined
    const reportedQr = await this.checkoutRepository.findLatestReportedQr(tab.id)
    const paymentReference = activeQr ? (activeQr.transferCode ?? tab.paymentReference) : null

    return {
      tabId: tab.id,
      sessionId: tab.sessionId,
      paymentReference,
      qr: activeQr ? toTabPaymentQr(activeQr, tab.sessionId, tab.id, paymentReference as string) : null,
      pendingTransfer: reportedQr ? toPaymentTransferReport(reportedQr) : null,
      settlementStatus: settlement.settlementStatus,
      orderingPaused: settlement.orderingPaused,
    }
  }

  async reportGuestPaymentQrTransfer(tabId: string, qrId: string): Promise<BillTabPaymentQrType> {
    try {
      const result = await this.checkoutRepository.reportGuestQrTransfer(tabId, qrId)
      const qr = toTabPaymentQr(result.qr, result.sessionId, result.tabId, result.paymentReference)

      if (result.changed) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: result.restaurantId,
          payload: {
            sessionId: result.sessionId,
            tabId: result.tabId,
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

  async confirmPayment(user: AccessTokenPayload, tabId: string, body: ConfirmPaymentBodyType) {
    const reconciliationNote = body.reconciliationNote?.trim() || null

    try {
      const result = await this.checkoutRepository.confirmPayment({
        restaurantId: user.restaurantId,
        tabId,
        membershipId: user.membershipId,
        method: body.method,
        billVersion: body.billVersion,
        amountReceivedVnd: body.amountReceivedVnd,
        reconciliationNote,
      })
      const response = toCloseResult(result)
      const payment = response.payment

      if (payment) {
        this.realtimeGateway.emitPaymentConfirmed({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: response.sessionId,
            tabId: response.tabId,
            paymentId: payment.id,
            method: payment.method,
            amountDueVnd: payment.amountDueVnd,
            amountReceivedVnd: payment.amountReceivedVnd,
            reconciliation: payment.reconciliation,
            confirmedAt: payment.confirmedAt,
          },
        })
      }

      this.realtimeGateway.emitPaymentQrChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          tabId: response.tabId,
          qrId: null,
          change: 'invalidated',
        },
      })

      this.realtimeGateway.emitBillTabClosed({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          tabId: response.tabId,
          closeReason: response.closeReason,
          closedAt: response.closedAt,
        },
      })

      if (response.sessionStatus === 'CLOSED') {
        this.realtimeGateway.emitSessionClosed({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: response.sessionId,
            closeReason: response.closeReason,
            closedAt: response.closedAt,
          },
        })
      }

      return response
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async abandonTab(user: AccessTokenPayload, tabId: string) {
    try {
      const result = await this.checkoutRepository.abandonTab({
        restaurantId: user.restaurantId,
        tabId,
        membershipId: user.membershipId,
      })
      const response = toCloseResult(result)

      this.realtimeGateway.emitPaymentQrChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          tabId: response.tabId,
          qrId: null,
          change: 'invalidated',
        },
      })

      this.realtimeGateway.emitBillTabClosed({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: response.sessionId,
          tabId: response.tabId,
          closeReason: response.closeReason,
          closedAt: response.closedAt,
        },
      })

      if (response.sessionStatus === 'CLOSED') {
        this.realtimeGateway.emitSessionClosed({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: response.sessionId,
            closeReason: response.closeReason,
            closedAt: response.closedAt,
          },
        })
      }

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
        case 'TAB_NOT_FOUND':
          throw PaymentTabNotFoundException
        case 'TAB_CLOSED':
          throw PaymentTabClosedException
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
        case 'PAYMENT_UNDER_REVIEW':
          throw PaymentUnderReviewException
        case 'PAYMENT_QR_REQUIRED':
          throw PaymentQrRequiredException
        case 'PAYMENT_QR_INVALID':
          throw PaymentQrInvalidException
        case 'PAYMENT_QR_NOT_FOUND':
          throw PaymentQrNotFoundException
        case 'PAYMENT_QR_AMOUNT_INVALID':
          throw PaymentQrAmountInvalidException
        case 'BILL_CHANGED':
          throw BillChangedException
        case 'PAYMENT_AMOUNT_LIMIT_EXCEEDED':
          throw PaymentAmountLimitExceededException
      }
    }

    throw error
  }
}
