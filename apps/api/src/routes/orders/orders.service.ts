import { Injectable } from '@nestjs/common'
import type { FinalDeliveryOutcome, SessionSettlementState } from '../../shared/payment/settlement'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  SessionClosedException,
  SessionNotFoundException,
  SessionRestaurantSuspendedException,
} from '../sessions/sessions.error'
import {
  MenuItemUnavailableException,
  MenuOptionUnavailableException,
  OrderDomainError,
  OrderItemNotFoundException,
  OrderAmountLimitExceededException,
  OrderItemReasonRequiredException,
  OrderItemStatusConflictException,
  OrderingPausedException,
} from './orders.error'
import type {
  CreateOrderBatchBodyType,
  GuestOrdersResType,
  KitchenQueueItemType,
  KitchenQueueResType,
  KitchenStatsType,
  KitchenUpdateOrderItemStatusBodyType,
  OrderActorType,
  OrderBatchType,
  OrderItemStatus,
  OrderItemType,
  OrderSessionContextType,
  StaffOrderBatchType,
  StaffOrdersQueryType,
  StaffOrdersResType,
  StaffUpdateOrderItemStatusBodyType,
} from './orders.model'
import {
  OrdersRepository,
  type KitchenItemRecord,
  type OrderBatchRecord,
  type OrderItemRecord,
  type StaffOrderBatchRecord,
} from './orders.repo'

const kitchenAllowedFrom: Record<
  KitchenUpdateOrderItemStatusBodyType['status'],
  { allowedFrom: OrderItemStatus[]; requiresNote: boolean }
> = {
  ACCEPTED: {
    allowedFrom: ['PENDING'],
    requiresNote: false,
  },
  PREPARING: {
    allowedFrom: ['ACCEPTED'],
    requiresNote: false,
  },
  READY: {
    allowedFrom: ['PREPARING'],
    requiresNote: false,
  },
  REJECTED: {
    allowedFrom: ['PENDING', 'ACCEPTED'],
    requiresNote: true,
  },
}

const normalizeNote = (note: string | null | undefined) => note?.trim() || null

const toOrderItem = (item: OrderItemRecord): OrderItemType => ({
  id: item.id,
  sessionId: item.sessionId,
  batchId: item.batchId,
  menuItemId: item.menuItemId,
  nameSnapshot: item.nameSnapshot,
  unitPriceVnd: item.unitPriceVnd,
  quantity: item.quantity,
  note: item.note,
  optionSetKey: item.optionSetKey,
  status: item.status,
  prepMinutes: item.prepMinutes,
  dueAt: item.dueAt.toISOString(),
  isRushed: item.isRushed,
  createdAt: item.createdAt.toISOString(),
  updatedAt: item.updatedAt.toISOString(),
  options: item.options.map((option) => ({
    id: option.id,
    optionId: option.optionId,
    optionNameSnapshot: option.optionNameSnapshot,
    sortOrder: option.sortOrder,
  })),
  statusHistory: item.statusHistory.map((entry) => ({
    id: entry.id,
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    actorType: entry.actorType as OrderActorType,
    actorName: entry.actorMembership?.user.displayName ?? null,
    occurredAt: entry.occurredAt.toISOString(),
    note: entry.note,
  })),
})

const toOrderBatch = (batch: OrderBatchRecord): OrderBatchType => ({
  id: batch.id,
  sessionId: batch.sessionId,
  createdAt: batch.createdAt.toISOString(),
  createdByMembershipId: batch.createdByMembershipId,
  createdByName: batch.createdByMembership?.user.displayName ?? null,
  orderItems: batch.orderItems.map(toOrderItem),
})

const toSessionContext = (session: {
  id: string
  tableId: string
  guestDisplayName: string | null
  openedAt: Date
  status: 'OPEN' | 'CLOSED'
  table: { name: string }
}): OrderSessionContextType => ({
  id: session.id,
  tableId: session.tableId,
  tableName: session.table.name,
  guestDisplayName: session.guestDisplayName,
  openedAt: session.openedAt.toISOString(),
  status: session.status,
})

const toStaffOrderBatch = (batch: StaffOrderBatchRecord): StaffOrderBatchType => ({
  ...toOrderBatch(batch),
  session: toSessionContext(batch.session),
})

const toKitchenQueueItem = (item: KitchenItemRecord): KitchenQueueItemType => ({
  ...toOrderItem(item),
  session: toSessionContext(item.session),
})

interface SettlementEventResult {
  sessionId: string
  reviewIds: string[]
  deliveryOutcome: FinalDeliveryOutcome | null
  settlementState: SessionSettlementState | null
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async createGuestOrderBatch(sessionId: string, body: CreateOrderBatchBodyType) {
    try {
      const result = await this.ordersRepository.createGuestBatch(sessionId, body)
      const batch = toOrderBatch(result.batch)

      if (result.created) {
        this.realtimeGateway.emitBatchCreated({
          restaurantId: result.batch.restaurantId,
          payload: {
            sessionId: batch.sessionId,
            batchId: batch.id,
            createdAt: batch.createdAt,
          },
        })
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: result.batch.restaurantId,
          payload: {
            sessionId: batch.sessionId,
            qrId: null,
            change: 'invalidated',
          },
        })
      }

      return batch
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listGuestOrders(sessionId: string): Promise<GuestOrdersResType> {
    await this.findOpenSession(sessionId)
    const batches = await this.ordersRepository.findGuestBatches(sessionId)

    return {
      sessionId,
      batches: batches.map(toOrderBatch),
    }
  }

  async cancelGuestOrderItem(sessionId: string, itemId: string) {
    const session = await this.findOpenSession(sessionId)

    try {
      const result = await this.ordersRepository.transitionItem({
        restaurantId: session.restaurantId,
        itemId,
        expectedSessionId: sessionId,
        allowedFrom: ['PENDING'],
        toStatus: 'CANCELLED',
        actorType: 'GUEST',
        actorMembershipId: null,
        note: null,
      })
      const item = toOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: session.restaurantId,
        payload: {
          sessionId: result.sessionId,
          batchId: result.batchId,
          itemId: item.id,
          fromStatus: result.fromStatus,
          toStatus: item.status,
          updatedAt: item.updatedAt,
        },
      })

      if (result.billChanged) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: session.restaurantId,
          payload: {
            sessionId: result.sessionId,
            qrId: null,
            change: 'invalidated',
          },
        })
      }

      this.emitSettlementEvents(session.restaurantId, result)

      return item
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async getKitchenQueue(restaurantId: string): Promise<KitchenQueueResType> {
    const queue = await this.ordersRepository.findKitchenQueue(restaurantId)

    return {
      active: queue.active.map(toKitchenQueueItem),
      ready: queue.ready.map(toKitchenQueueItem),
      recentlyDone: queue.recentlyDone.map(toKitchenQueueItem),
    }
  }

  async getKitchenStats(restaurantId: string): Promise<KitchenStatsType> {
    return this.ordersRepository.findKitchenStats(restaurantId)
  }

  async updateKitchenItemStatus(user: AccessTokenPayload, itemId: string, body: KitchenUpdateOrderItemStatusBodyType) {
    const transition = kitchenAllowedFrom[body.status]
    const note = normalizeNote(body.note)

    if (transition.requiresNote && !note) {
      throw OrderItemReasonRequiredException
    }

    try {
      const result = await this.ordersRepository.transitionItem({
        restaurantId: user.restaurantId,
        itemId,
        allowedFrom: transition.allowedFrom,
        toStatus: body.status,
        actorType: user.role,
        actorMembershipId: user.membershipId,
        note,
      })
      const item = toOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: result.sessionId,
          batchId: result.batchId,
          itemId: item.id,
          fromStatus: result.fromStatus,
          toStatus: item.status,
          updatedAt: item.updatedAt,
        },
      })

      if (result.billChanged) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: result.sessionId,
            qrId: null,
            change: 'invalidated',
          },
        })
      }

      this.emitSettlementEvents(user.restaurantId, result)

      return item
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listStaffOrders(restaurantId: string, query: StaffOrdersQueryType): Promise<StaffOrdersResType> {
    const batches = await this.ordersRepository.findStaffOrders(restaurantId, query)

    return {
      batches: batches.map(toStaffOrderBatch),
    }
  }

  async updateStaffItemStatus(user: AccessTokenPayload, itemId: string, body: StaffUpdateOrderItemStatusBodyType) {
    const note = normalizeNote(body.note)
    const allowedFrom: OrderItemStatus[] =
      body.status === 'SERVED' ? ['READY'] : ['PENDING', 'ACCEPTED', 'PREPARING', 'READY']

    if (body.status === 'CANCELLED' && !note) {
      throw OrderItemReasonRequiredException
    }

    try {
      const result = await this.ordersRepository.transitionItem({
        restaurantId: user.restaurantId,
        itemId,
        allowedFrom,
        toStatus: body.status,
        actorType: user.role,
        actorMembershipId: user.membershipId,
        note,
      })
      const item = toOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: result.sessionId,
          batchId: result.batchId,
          itemId: item.id,
          fromStatus: result.fromStatus,
          toStatus: item.status,
          updatedAt: item.updatedAt,
        },
      })

      if (result.billChanged) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: result.sessionId,
            qrId: null,
            change: 'invalidated',
          },
        })
      }

      this.emitSettlementEvents(user.restaurantId, result)

      return item
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  private emitSettlementEvents(restaurantId: string, result: SettlementEventResult) {
    const outcome = result.deliveryOutcome
    const updatedAt = new Date().toISOString()
    const state = result.settlementState ?? outcome?.state ?? null

    if (outcome?.action === 'APPLIED') {
      this.realtimeGateway.emitPaymentConfirmed({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          paymentId: outcome.payment.id,
          method: outcome.payment.method,
          amountDueVnd: outcome.payment.amountDueVnd,
          amountReceivedVnd: outcome.payment.amountReceivedVnd,
          reconciliation: outcome.payment.reconciliation,
          confirmedAt: outcome.payment.confirmedAt.toISOString(),
        },
      })
    }

    if (outcome && outcome.action !== 'NONE' && outcome.qrInvalidated) {
      this.realtimeGateway.emitPaymentQrChanged({
        restaurantId,
        payload: {
          sessionId: result.sessionId,
          qrId: null,
          change: 'invalidated',
        },
      })
    }

    const shouldEmitSettlement =
      Boolean(state) &&
      (outcome?.action === 'APPLIED' ||
        outcome?.action === 'REVIEW' ||
        outcome?.action === 'WAITING_SERVICE' ||
        (outcome?.action !== 'NONE' && Boolean(state)) ||
        result.reviewIds.length > 0)

    if (shouldEmitSettlement && state) {
      this.realtimeGateway.emitPaymentSettlementChanged({
        restaurantId,
        payload: {
          sessionId: result.sessionId,
          settlementStatus: state.settlementStatus,
          orderingPaused: state.orderingPaused,
          updatedAt,
        },
      })
    }

    if (outcome?.action === 'APPLIED') {
      this.realtimeGateway.emitSessionClosed({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          closeReason: 'PAYMENT_CONFIRMED',
          closedAt: outcome.closedAt.toISOString(),
        },
      })
    }

    const reviewIds = new Set(result.reviewIds)

    if (outcome?.action === 'REVIEW') {
      if (outcome.transactionId) {
        reviewIds.add(outcome.transactionId)
      }

      for (const reviewId of outcome.reviewIds) {
        reviewIds.add(reviewId)
      }
    }

    for (const reviewId of reviewIds) {
      this.realtimeGateway.emitPaymentReviewChanged({
        restaurantId,
        payload: {
          reviewId,
        },
      })
    }
  }

  private async findOpenSession(sessionId: string) {
    const session = await this.ordersRepository.findSessionForOrder(sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    if (session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (session.status !== 'OPEN') {
      throw SessionClosedException
    }

    return session
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof OrderDomainError) {
      switch (error.code) {
        case 'SESSION_NOT_FOUND':
          throw SessionNotFoundException
        case 'SESSION_CLOSED':
          throw SessionClosedException
        case 'RESTAURANT_SUSPENDED':
          throw SessionRestaurantSuspendedException
        case 'ITEM_UNAVAILABLE':
          throw MenuItemUnavailableException
        case 'OPTION_UNAVAILABLE':
          throw MenuOptionUnavailableException
        case 'ITEM_NOT_FOUND':
          throw OrderItemNotFoundException
        case 'ITEM_STATUS_CONFLICT':
          throw OrderItemStatusConflictException
        case 'REASON_REQUIRED':
          throw OrderItemReasonRequiredException
        case 'AMOUNT_LIMIT_EXCEEDED':
          throw OrderAmountLimitExceededException
        case 'ORDERING_PAUSED':
          throw OrderingPausedException
      }
    }

    throw error
  }
}
