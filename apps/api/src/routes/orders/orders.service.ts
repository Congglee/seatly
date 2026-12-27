import { ForbiddenException, Injectable } from '@nestjs/common'
import type { FinalDeliveryOutcome, TabSettlementState } from '../../shared/payment/settlement'
import { StaffRole } from '../../shared/constants/role.constant'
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
  OrderItemNotMovableException,
  OrderItemReasonRequiredException,
  OrderItemStatusConflictException,
  OrderingPausedException,
  OrderSameTabException,
  OrderTabClosedException,
  OrderTabNotFoundException,
} from './orders.error'
import type {
  CreateOrderBatchBodyType,
  KitchenStatsType,
  KitchenTabQueueItemType,
  KitchenTabQueueResType,
  KitchenUpdateOrderItemStatusBodyType,
  MoveOrderItemsBodyType,
  MoveOrderItemsResType,
  OrderActorType,
  OrderSessionContextType,
  OrderTabContextType,
  StaffOrdersQueryType,
  StaffTabOrderBatchType,
  StaffTabOrdersResType,
  StaffUpdateOrderItemStatusBodyType,
  TabOrderBatchType,
  TabOrderItemType,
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
  { allowedFrom: TabOrderItemType['status'][]; requiresNote: boolean }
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

const toOrderTabContext = (item: OrderItemRecord): OrderTabContextType => ({
  id: item.tab.id,
  number: item.tab.number,
  label: item.tab.label,
  status: item.tab.status,
})

const toTabOrderItem = (item: OrderItemRecord): TabOrderItemType => ({
  id: item.id,
  sessionId: item.sessionId,
  batchId: item.batchId,
  tabId: item.tabId,
  tab: toOrderTabContext(item),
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

const toTabOrderBatch = (batch: OrderBatchRecord): TabOrderBatchType => ({
  id: batch.id,
  sessionId: batch.sessionId,
  createdAt: batch.createdAt.toISOString(),
  createdByMembershipId: batch.createdByMembershipId,
  createdByName: batch.createdByMembership?.user.displayName ?? null,
  orderItems: batch.orderItems.map(toTabOrderItem),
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

const toStaffTabOrderBatch = (batch: StaffOrderBatchRecord): StaffTabOrderBatchType => ({
  ...toTabOrderBatch(batch),
  session: toSessionContext(batch.session),
})

const toKitchenTabQueueItem = (item: KitchenItemRecord): KitchenTabQueueItemType => ({
  ...toTabOrderItem(item),
  session: toSessionContext(item.session),
})

interface SettlementEventResult {
  sessionId: string
  tabId: string
  reviewIds: string[]
  deliveryOutcome: FinalDeliveryOutcome | null
  settlementState: TabSettlementState | null
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async createGuestOrderBatch(tabId: string, body: CreateOrderBatchBodyType) {
    try {
      const result = await this.ordersRepository.createGuestBatch(tabId, body)
      const batch = toTabOrderBatch(result.batch)

      if (result.created) {
        this.realtimeGateway.emitBatchCreated({
          restaurantId: result.batch.restaurantId,
          payload: {
            sessionId: batch.sessionId,
            tabId: result.tabId,
            batchId: batch.id,
            createdAt: batch.createdAt,
          },
        })
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: result.batch.restaurantId,
          payload: {
            sessionId: result.sessionId,
            tabId: result.tabId,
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

  async listGuestOrders(tabId: string): Promise<{ sessionId: string; tabId: string; batches: TabOrderBatchType[] }> {
    const tab = await this.findOpenTab(tabId)
    const batches = await this.ordersRepository.findGuestBatches(tab.id)

    return {
      sessionId: tab.sessionId,
      tabId: tab.id,
      batches: batches.map(toTabOrderBatch),
    }
  }

  async cancelGuestOrderItem(tabId: string, itemId: string) {
    const tab = await this.findOpenTab(tabId)

    try {
      const result = await this.ordersRepository.transitionItem({
        restaurantId: tab.restaurantId,
        itemId,
        expectedSessionId: tab.sessionId,
        expectedTabId: tab.id,
        allowedFrom: ['PENDING'],
        toStatus: 'CANCELLED',
        actorType: 'GUEST',
        actorMembershipId: null,
        note: null,
      })
      const item = toTabOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: tab.restaurantId,
        payload: {
          sessionId: result.sessionId,
          tabId: result.tabId,
          batchId: result.batchId,
          itemId: item.id,
          fromStatus: result.fromStatus,
          toStatus: item.status,
          updatedAt: item.updatedAt,
        },
      })

      if (result.billChanged) {
        this.realtimeGateway.emitPaymentQrChanged({
          restaurantId: tab.restaurantId,
          payload: {
            sessionId: result.sessionId,
            tabId: result.tabId,
            qrId: null,
            change: 'invalidated',
          },
        })
      }

      this.emitSettlementEvents(tab.restaurantId, result)

      return item
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async getKitchenQueue(restaurantId: string): Promise<KitchenTabQueueResType> {
    const queue = await this.ordersRepository.findKitchenQueue(restaurantId)

    return {
      active: queue.active.map(toKitchenTabQueueItem),
      ready: queue.ready.map(toKitchenTabQueueItem),
      recentlyDone: queue.recentlyDone.map(toKitchenTabQueueItem),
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
      const item = toTabOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: result.sessionId,
          tabId: result.tabId,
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
            tabId: result.tabId,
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

  async listStaffOrders(restaurantId: string, query: StaffOrdersQueryType): Promise<StaffTabOrdersResType> {
    const batches = await this.ordersRepository.findStaffOrders(restaurantId, query)

    return {
      batches: batches.map(toStaffTabOrderBatch),
    }
  }

  async updateStaffItemStatus(user: AccessTokenPayload, itemId: string, body: StaffUpdateOrderItemStatusBodyType) {
    const note = normalizeNote(body.note)
    const allowedFrom: TabOrderItemType['status'][] =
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
      const item = toTabOrderItem(result.item)

      this.realtimeGateway.emitItemStatusChanged({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: result.sessionId,
          tabId: result.tabId,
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
            tabId: result.tabId,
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

  async moveStaffItems(user: AccessTokenPayload, sourceTabId: string, body: MoveOrderItemsBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    try {
      const result = await this.ordersRepository.moveStaffItems({
        restaurantId: user.restaurantId,
        sourceTabId,
        targetTabId: body.targetTabId,
        membershipId: user.membershipId,
        itemIds: body.itemIds,
        batchId: body.batchId,
      })

      this.realtimeGateway.emitItemsMoved({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: result.sessionId,
          sourceTabId: result.sourceTabId,
          targetTabId: result.targetTabId,
          itemIds: result.movedItemIds,
          movedAt: result.movedAt.toISOString(),
        },
      })

      for (const tabId of [result.sourceTabId, result.targetTabId]) {
        if (
          (tabId === result.sourceTabId && result.sourceQrInvalidated) ||
          (tabId === result.targetTabId && result.targetQrInvalidated)
        ) {
          this.realtimeGateway.emitPaymentQrChanged({
            restaurantId: user.restaurantId,
            payload: {
              sessionId: result.sessionId,
              tabId,
              qrId: null,
              change: 'invalidated',
            },
          })
        }
      }

      const updatedAt = result.movedAt.toISOString()

      for (const [tabId, state] of [
        [result.sourceTabId, result.sourceState],
        [result.targetTabId, result.targetState],
      ] as const) {
        this.realtimeGateway.emitPaymentSettlementChanged({
          restaurantId: user.restaurantId,
          payload: {
            sessionId: result.sessionId,
            tabId,
            settlementStatus: state.settlementStatus,
            orderingPaused: state.orderingPaused,
            updatedAt,
          },
        })
      }

      for (const reviewId of result.reviewIds) {
        this.realtimeGateway.emitPaymentReviewChanged({
          restaurantId: user.restaurantId,
          payload: { reviewId },
        })
      }

      const response: MoveOrderItemsResType = {
        sessionId: result.sessionId,
        sourceTabId: result.sourceTabId,
        targetTabId: result.targetTabId,
        movedCount: result.movedCount,
        movedItemIds: result.movedItemIds,
      }

      return response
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
          tabId: outcome.tabId,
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
          tabId: result.tabId,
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
          tabId: result.tabId,
          settlementStatus: state.settlementStatus,
          orderingPaused: state.orderingPaused,
          updatedAt,
        },
      })
    }

    if (outcome?.action === 'APPLIED') {
      this.realtimeGateway.emitBillTabClosed({
        restaurantId,
        payload: {
          sessionId: outcome.sessionId,
          tabId: outcome.tabId,
          closeReason: 'PAYMENT_CONFIRMED',
          closedAt: outcome.closedAt.toISOString(),
        },
      })

      if (outcome.sessionClosed) {
        this.realtimeGateway.emitSessionClosed({
          restaurantId,
          payload: {
            sessionId: outcome.sessionId,
            closeReason: 'PAYMENT_CONFIRMED',
            closedAt: outcome.closedAt.toISOString(),
          },
        })
      }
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

  private async findOpenTab(tabId: string) {
    const tab = await this.ordersRepository.findTabForOrder(tabId)

    if (!tab) {
      throw OrderTabNotFoundException
    }

    if (tab.session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (tab.session.status !== 'OPEN') {
      throw SessionClosedException
    }

    if (tab.status !== 'OPEN') {
      throw OrderTabClosedException
    }

    return tab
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
        case 'TAB_NOT_FOUND':
          throw OrderTabNotFoundException
        case 'TAB_CLOSED':
          throw OrderTabClosedException
        case 'SAME_TAB':
          throw OrderSameTabException
        case 'ITEM_NOT_MOVABLE':
          throw OrderItemNotMovableException
      }
    }

    throw error
  }
}
