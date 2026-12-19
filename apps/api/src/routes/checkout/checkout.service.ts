import { Injectable } from '@nestjs/common'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import { SessionClosedException, SessionNotFoundException } from '../sessions/sessions.error'
import {
  CheckoutDomainError,
  PaymentAlreadyExistsException,
  ReconciliationNoteNotAllowedException,
  ReconciliationNoteRequiredException,
} from './checkout.error'
import type {
  BillItemType,
  ConfirmCashPaymentBodyType,
  PaymentType,
  SessionBillType,
  SessionCloseResultType,
} from './checkout.model'
import {
  CheckoutRepository,
  type CheckoutCloseRecord,
  type CheckoutSessionRecord,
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

const toSessionBill = (session: CheckoutSessionRecord): SessionBillType => {
  const items = session.orderItems.map(toBillItem)
  const amountDueVnd = items.reduce((total, item) => total + item.lineTotalVnd, 0)
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)
  const unservedItemCount = items.filter((item) => item.isUnserved).reduce((total, item) => total + item.quantity, 0)

  return {
    sessionId: session.id,
    tableId: session.tableId,
    tableName: session.table.name,
    guestDisplayName: session.guestDisplayName,
    openedAt: session.openedAt.toISOString(),
    status: session.status,
    items,
    amountDueVnd,
    itemCount,
    unservedItemCount,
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

  async confirmCashPayment(
    user: AccessTokenPayload,
    sessionId: string,
    body: ConfirmCashPaymentBodyType,
  ): Promise<SessionCloseResultType> {
    const reconciliationNote = body.reconciliationNote?.trim() || null

    try {
      const result = await this.checkoutRepository.confirmCashPayment({
        restaurantId: user.restaurantId,
        sessionId,
        membershipId: user.membershipId,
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
        case 'RECONCILIATION_NOTE_REQUIRED':
          throw ReconciliationNoteRequiredException
        case 'RECONCILIATION_NOTE_NOT_ALLOWED':
          throw ReconciliationNoteNotAllowedException
        case 'PAYMENT_ALREADY_EXISTS':
          throw PaymentAlreadyExistsException
      }
    }

    throw error
  }
}
