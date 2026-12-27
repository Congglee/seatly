import { Injectable } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { readSepayConfig } from '../../shared/payment/sepay-config'
import {
  attemptSettlementOnFinalDelivery,
  downgradeWaitingTransactionsForTab,
  getTabOrderingPaused,
  getTabSettlement,
  invalidateActiveTabQrs,
} from '../../shared/payment/settlement'
import { PrismaService } from '../../shared/services/prisma.service'
import type { Prisma } from '../../generated/prisma/client'
import {
  MAX_VND_AMOUNT,
  type CreateOrderBatchBodyType,
  type KitchenStatsType,
  type OrderItemStatus,
  type StaffOrdersQueryType,
} from './orders.model'
import { OrderDomainError } from './orders.error'

const orderItemInclude = {
  tab: {
    select: {
      id: true,
      number: true,
      label: true,
      status: true,
    },
  },
  options: {
    orderBy: {
      sortOrder: 'asc' as const,
    },
  },
  statusHistory: {
    orderBy: {
      occurredAt: 'asc' as const,
    },
    include: {
      actorMembership: {
        include: {
          user: {
            select: {
              displayName: true,
            },
          },
        },
      },
    },
  },
} as const

const batchInclude = {
  createdByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
  orderItems: {
    orderBy: {
      createdAt: 'asc' as const,
    },
    include: orderItemInclude,
  },
} as const

const staffSessionSelect = {
  select: {
    id: true,
    status: true,
    tableId: true,
    guestDisplayName: true,
    openedAt: true,
    table: {
      select: {
        name: true,
      },
    },
  },
} as const

const staffBatchInclude = {
  ...batchInclude,
  session: staffSessionSelect,
} as const

const kitchenItemInclude = {
  ...orderItemInclude,
  session: staffSessionSelect,
} as const

export type OrderItemRecord = Prisma.OrderItemGetPayload<{
  include: typeof orderItemInclude
}>

export type OrderBatchRecord = Prisma.OrderBatchGetPayload<{
  include: typeof batchInclude
}>

export type StaffOrderBatchRecord = Prisma.OrderBatchGetPayload<{
  include: typeof staffBatchInclude
}>

export type KitchenItemRecord = Prisma.OrderItemGetPayload<{
  include: typeof kitchenItemInclude
}>

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const getVietnamDayBounds = (now = new Date()) => {
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS)
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - VIETNAM_OFFSET_MS)

  return {
    start,
    end: new Date(start.getTime() + DAY_MS),
    date: local.toISOString().slice(0, 10),
  }
}

@Injectable()
export class OrdersRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findTabForOrder(tabId: string) {
    return this.prismaService.billTab.findUnique({
      where: {
        id: tabId,
      },
      include: {
        session: {
          include: {
            restaurant: {
              select: {
                status: true,
                settings: {
                  select: {
                    kitchenBufferMinutes: true,
                  },
                },
              },
            },
          },
        },
      },
    })
  }

  findGuestBatches(tabId: string) {
    return this.prismaService.orderBatch.findMany({
      where: {
        orderItems: {
          some: {
            tabId,
          },
        },
      },
      include: {
        createdByMembership: {
          select: {
            user: {
              select: {
                displayName: true,
              },
            },
          },
        },
        orderItems: {
          where: {
            tabId,
          },
          orderBy: {
            createdAt: 'asc' as const,
          },
          include: orderItemInclude,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })
  }

  async createGuestBatch(tabId: string, body: CreateOrderBatchBodyType) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const tabRef = await tx.billTab.findUnique({
          where: {
            id: tabId,
          },
          select: {
            id: true,
            sessionId: true,
          },
        })

        if (!tabRef) {
          throw new OrderDomainError('TAB_NOT_FOUND')
        }

        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions WHERE id = ${tabRef.sessionId}::uuid FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new OrderDomainError('SESSION_NOT_FOUND')
        }

        const tab = await tx.billTab.findUnique({
          where: {
            id: tabId,
          },
          include: {
            session: {
              include: {
                restaurant: {
                  select: {
                    status: true,
                    settings: {
                      select: {
                        kitchenBufferMinutes: true,
                      },
                    },
                  },
                },
              },
            },
          },
        })

        if (!tab) {
          throw new OrderDomainError('TAB_NOT_FOUND')
        }

        if (tab.session.restaurant.status !== 'ACTIVE') {
          throw new OrderDomainError('RESTAURANT_SUSPENDED')
        }

        if (tab.session.status !== 'OPEN') {
          throw new OrderDomainError('SESSION_CLOSED')
        }

        if (tab.status !== 'OPEN') {
          throw new OrderDomainError('TAB_CLOSED')
        }

        const existingBatch = await tx.orderBatch.findUnique({
          where: {
            sessionId_idempotencyKey: {
              sessionId: tab.sessionId,
              idempotencyKey: body.idempotencyKey,
            },
          },
          include: batchInclude,
        })

        if (existingBatch) {
          return {
            batch: existingBatch,
            created: false,
            sessionId: tab.sessionId,
            tabId: tab.id,
          }
        }

        if (await getTabOrderingPaused(tx, tab.id)) {
          throw new OrderDomainError('ORDERING_PAUSED')
        }

        const menuItemIds = [...new Set(body.items.map((item) => item.menuItemId))]
        const menuItems = await tx.menuItem.findMany({
          where: {
            id: {
              in: menuItemIds,
            },
            restaurantId: tab.restaurantId,
          },
          include: {
            menuOptions: true,
          },
        })
        const menuItemById = new Map(menuItems.map((item) => [item.id, item]))
        const submittedAt = new Date()
        const bufferMinutes = tab.session.restaurant.settings?.kitchenBufferMinutes ?? 5
        const existingBillItems = await tx.orderItem.findMany({
          where: {
            tabId: tab.id,
            status: {
              notIn: ['CANCELLED', 'REJECTED'],
            },
          },
          select: {
            quantity: true,
            unitPriceVnd: true,
          },
        })
        let tabTotalVnd = existingBillItems.reduce((total, item) => total + item.quantity * item.unitPriceVnd, 0)

        const itemCreates = body.items.map((line) => {
          const menuItem = menuItemById.get(line.menuItemId)

          if (!menuItem || menuItem.status !== 'ACTIVE') {
            throw new OrderDomainError('ITEM_UNAVAILABLE')
          }

          tabTotalVnd += menuItem.priceVnd * line.quantity

          if (tabTotalVnd > MAX_VND_AMOUNT) {
            throw new OrderDomainError('AMOUNT_LIMIT_EXCEEDED')
          }

          const selectedOptionIds = [...new Set(line.optionIds ?? [])]
          const optionsById = new Map(menuItem.menuOptions.map((option) => [option.id, option]))
          const selectedOptions = selectedOptionIds
            .map((optionId) => {
              const option = optionsById.get(optionId)

              if (!option || !option.isActive) {
                throw new OrderDomainError('OPTION_UNAVAILABLE')
              }

              return option
            })
            .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'))
          const optionSetKey = createHash('sha256')
            .update([...selectedOptionIds].sort().join(','))
            .digest('hex')
          const dueAt = new Date(submittedAt.getTime() + (menuItem.prepMinutes + bufferMinutes) * 60_000)

          return {
            restaurantId: tab.restaurantId,
            sessionId: tab.sessionId,
            tabId: tab.id,
            menuItemId: menuItem.id,
            nameSnapshot: menuItem.name,
            unitPriceVnd: menuItem.priceVnd,
            quantity: line.quantity,
            note: line.note?.trim() || null,
            optionSetKey,
            status: 'PENDING' as const,
            prepMinutes: menuItem.prepMinutes,
            dueAt,
            isRushed: false,
            createdAt: submittedAt,
            options: {
              create: selectedOptions.map((option) => ({
                optionId: option.id,
                optionNameSnapshot: option.name,
                sortOrder: option.sortOrder,
              })),
            },
            statusHistory: {
              create: {
                restaurantId: tab.restaurantId,
                fromStatus: null,
                toStatus: 'PENDING' as const,
                actorType: 'GUEST',
                actorMembershipId: null,
                occurredAt: submittedAt,
                note: null,
              },
            },
          }
        })

        const batch = await tx.orderBatch.create({
          data: {
            restaurantId: tab.restaurantId,
            sessionId: tab.sessionId,
            idempotencyKey: body.idempotencyKey,
            createdByMembershipId: null,
            createdAt: submittedAt,
            orderItems: {
              create: itemCreates,
            },
          },
          include: batchInclude,
        })

        await invalidateActiveTabQrs(tx, tab.id, submittedAt)
        await downgradeWaitingTransactionsForTab(tx, tab.id, 'BILL_CHANGED')

        return {
          batch,
          created: true,
          sessionId: tab.sessionId,
          tabId: tab.id,
        }
      })
    } catch (error) {
      if (error instanceof OrderDomainError) {
        throw error
      }

      if (isConstraintError(error, 'order_batches_session_idempotency_key') || isPrismaErrorCode(error, 'P2002')) {
        const existingBatch = await this.prismaService.orderBatch.findUnique({
          where: {
            sessionId_idempotencyKey: {
              sessionId: (await this.prismaService.billTab.findUniqueOrThrow({ where: { id: tabId } })).sessionId,
              idempotencyKey: body.idempotencyKey,
            },
          },
          include: batchInclude,
        })

        if (existingBatch) {
          const tab = await this.prismaService.billTab.findUniqueOrThrow({
            where: { id: tabId },
            select: { sessionId: true },
          })
          return {
            batch: existingBatch,
            created: false,
            sessionId: tab.sessionId,
            tabId,
          }
        }
      }

      throw error
    }
  }

  async transitionItem(params: {
    restaurantId: string
    itemId: string
    expectedSessionId?: string
    expectedTabId?: string
    allowedFrom: OrderItemStatus[]
    toStatus: OrderItemStatus
    actorType: 'GUEST' | 'OWNER' | 'EMPLOYEE' | 'KITCHEN'
    actorMembershipId: string | null
    note: string | null
  }) {
    return this.prismaService.$transaction(async (tx) => {
      const existingItem = await tx.orderItem.findFirst({
        where: {
          id: params.itemId,
          restaurantId: params.restaurantId,
          ...(params.expectedSessionId ? { sessionId: params.expectedSessionId } : {}),
          ...(params.expectedTabId ? { tabId: params.expectedTabId } : {}),
        },
        select: {
          id: true,
          sessionId: true,
          tabId: true,
        },
      })

      if (!existingItem) {
        throw new OrderDomainError('ITEM_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${existingItem.sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new OrderDomainError('SESSION_NOT_FOUND')
      }

      const lockedItems = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM order_items
        WHERE id = ${params.itemId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedItems.length === 0) {
        throw new OrderDomainError('ITEM_NOT_FOUND')
      }

      const item = await tx.orderItem.findFirst({
        where: {
          id: params.itemId,
          restaurantId: params.restaurantId,
          ...(params.expectedSessionId ? { sessionId: params.expectedSessionId } : {}),
          ...(params.expectedTabId ? { tabId: params.expectedTabId } : {}),
        },
        include: {
          session: {
            select: {
              id: true,
              status: true,
            },
          },
          tab: {
            select: {
              id: true,
              status: true,
            },
          },
        },
      })

      if (!item) {
        throw new OrderDomainError('ITEM_NOT_FOUND')
      }

      if (item.session.status !== 'OPEN') {
        throw new OrderDomainError('SESSION_CLOSED')
      }

      if (item.tab.status !== 'OPEN') {
        throw new OrderDomainError('TAB_CLOSED')
      }

      if (!params.allowedFrom.includes(item.status)) {
        throw new OrderDomainError('ITEM_STATUS_CONFLICT')
      }

      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${item.restaurantId}::uuid
        FOR NO KEY UPDATE
      `

      const occurredAt = new Date()

      await tx.orderItem.update({
        where: {
          id: item.id,
        },
        data: {
          status: params.toStatus,
        },
      })

      await tx.orderItemStatusHistory.create({
        data: {
          restaurantId: item.restaurantId,
          orderItemId: item.id,
          fromStatus: item.status,
          toStatus: params.toStatus,
          actorType: params.actorType,
          actorMembershipId: params.actorMembershipId,
          occurredAt,
          note: params.note,
        },
      })

      const billChanged = params.toStatus === 'CANCELLED' || params.toStatus === 'REJECTED'
      let reviewIds: string[] = []

      if (billChanged) {
        await invalidateActiveTabQrs(tx, item.tabId, occurredAt)
        reviewIds = await downgradeWaitingTransactionsForTab(tx, item.tabId, 'BILL_CHANGED')
      }

      const sepayConfigResult = readSepayConfig()
      const deliveryOutcome =
        params.toStatus === 'SERVED'
          ? await attemptSettlementOnFinalDelivery({
              tx,
              restaurantId: params.restaurantId,
              sessionId: item.sessionId,
              tabId: item.tabId,
              config: sepayConfigResult.ok ? sepayConfigResult.config : null,
              now: occurredAt,
            })
          : null
      const settlementState = deliveryOutcome?.state ?? (billChanged ? await getTabSettlement(tx, item.tabId) : null)

      const updatedItem = await tx.orderItem.findUniqueOrThrow({
        where: {
          id: item.id,
        },
        include: orderItemInclude,
      })

      return {
        item: updatedItem,
        batchId: item.batchId,
        sessionId: item.sessionId,
        tabId: item.tabId,
        fromStatus: item.status,
        billChanged,
        reviewIds,
        deliveryOutcome,
        settlementState,
      }
    })
  }

  async moveStaffItems(params: {
    restaurantId: string
    sourceTabId: string
    targetTabId: string
    membershipId: string
    itemIds?: string[]
    batchId?: string
  }) {
    return this.prismaService.$transaction(async (tx) => {
      const sourceRef = await tx.billTab.findFirst({
        where: { id: params.sourceTabId, restaurantId: params.restaurantId },
        select: { id: true, sessionId: true },
      })
      const targetRef = await tx.billTab.findFirst({
        where: { id: params.targetTabId, restaurantId: params.restaurantId },
        select: { id: true, sessionId: true },
      })

      if (!sourceRef || !targetRef) {
        throw new OrderDomainError('TAB_NOT_FOUND')
      }

      if (sourceRef.id === targetRef.id) {
        throw new OrderDomainError('SAME_TAB')
      }

      if (sourceRef.sessionId !== targetRef.sessionId) {
        throw new OrderDomainError('TAB_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${sourceRef.sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new OrderDomainError('SESSION_NOT_FOUND')
      }

      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${params.restaurantId}::uuid
        FOR NO KEY UPDATE
      `

      const session = await tx.session.findUnique({
        where: { id: sourceRef.sessionId },
        select: { id: true, status: true },
      })

      if (!session || session.status !== 'OPEN') {
        throw new OrderDomainError('SESSION_CLOSED')
      }

      const tabs = await tx.billTab.findMany({
        where: {
          id: { in: [sourceRef.id, targetRef.id] },
          restaurantId: params.restaurantId,
        },
        select: { id: true, status: true },
      })
      const tabById = new Map(tabs.map((tab) => [tab.id, tab]))

      if (tabById.get(sourceRef.id)?.status !== 'OPEN' || tabById.get(targetRef.id)?.status !== 'OPEN') {
        throw new OrderDomainError('TAB_CLOSED')
      }

      const itemWhere: Prisma.OrderItemWhereInput = {
        restaurantId: params.restaurantId,
        sessionId: sourceRef.sessionId,
        tabId: sourceRef.id,
        status: { notIn: ['CANCELLED', 'REJECTED'] },
        ...(params.batchId ? { batchId: params.batchId } : { id: { in: params.itemIds ?? [] } }),
      }
      const items = await tx.orderItem.findMany({
        where: itemWhere,
        select: { id: true },
      })

      if (params.itemIds) {
        const expectedCount = new Set(params.itemIds).size

        if (items.length !== expectedCount) {
          throw new OrderDomainError('ITEM_NOT_MOVABLE')
        }
      }

      if (items.length === 0) {
        throw new OrderDomainError('ITEM_NOT_FOUND')
      }

      const movedItemIds = items.map((item) => item.id)
      const movedAt = new Date()

      await tx.orderItem.updateMany({
        where: {
          id: { in: movedItemIds },
          tabId: sourceRef.id,
        },
        data: {
          tabId: targetRef.id,
        },
      })

      await tx.orderItemTabMove.createMany({
        data: movedItemIds.map((orderItemId) => ({
          restaurantId: params.restaurantId,
          orderItemId,
          fromTabId: sourceRef.id,
          toTabId: targetRef.id,
          movedByMembershipId: params.membershipId,
          movedAt,
        })),
      })

      const sourceQrInvalidated = await invalidateActiveTabQrs(tx, sourceRef.id, movedAt)
      const targetQrInvalidated = await invalidateActiveTabQrs(tx, targetRef.id, movedAt)
      const sourceReviewIds = await downgradeWaitingTransactionsForTab(tx, sourceRef.id, 'BILL_CHANGED')
      const targetReviewIds = await downgradeWaitingTransactionsForTab(tx, targetRef.id, 'BILL_CHANGED')
      const sourceState = await getTabSettlement(tx, sourceRef.id)
      const targetState = await getTabSettlement(tx, targetRef.id)

      return {
        sessionId: sourceRef.sessionId,
        sourceTabId: sourceRef.id,
        targetTabId: targetRef.id,
        movedItemIds,
        movedCount: movedItemIds.length,
        movedAt,
        sourceQrInvalidated,
        targetQrInvalidated,
        sourceState,
        targetState,
        reviewIds: [...new Set([...sourceReviewIds, ...targetReviewIds])],
      }
    })
  }

  async findKitchenQueue(restaurantId: string) {
    const { start: startOfDay } = getVietnamDayBounds()
    const [active, ready, recentlyDone] = await Promise.all([
      this.prismaService.orderItem.findMany({
        where: {
          restaurantId,
          status: {
            in: ['PENDING', 'ACCEPTED', 'PREPARING'],
          },
          session: {
            status: 'OPEN',
          },
          tab: {
            status: 'OPEN',
          },
        },
        include: kitchenItemInclude,
        orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
        take: 200,
      }),
      this.prismaService.orderItem.findMany({
        where: {
          restaurantId,
          status: 'READY',
          session: {
            status: 'OPEN',
          },
          tab: {
            status: 'OPEN',
          },
        },
        include: kitchenItemInclude,
        orderBy: [{ updatedAt: 'asc' }, { dueAt: 'asc' }],
        take: 100,
      }),
      this.prismaService.orderItem.findMany({
        where: {
          restaurantId,
          status: {
            in: ['SERVED', 'REJECTED', 'CANCELLED'],
          },
          updatedAt: {
            gte: startOfDay,
          },
        },
        include: kitchenItemInclude,
        orderBy: {
          updatedAt: 'desc',
        },
        take: 20,
      }),
    ])

    return {
      active,
      ready,
      recentlyDone,
    }
  }

  async findKitchenStats(restaurantId: string): Promise<KitchenStatsType> {
    const { start, end, date } = getVietnamDayBounds()
    const readyEvents = await this.prismaService.orderItemStatusHistory.findMany({
      where: {
        restaurantId,
        toStatus: 'READY',
        occurredAt: {
          gte: start,
          lt: end,
        },
      },
      select: {
        orderItemId: true,
        occurredAt: true,
        orderItem: {
          select: {
            dueAt: true,
          },
        },
      },
    })

    if (readyEvents.length === 0) {
      return {
        date,
        completedCount: 0,
        onTimeCount: 0,
        averagePrepMinutes: null,
        onTimeRatePct: null,
      }
    }

    const orderItemIds = [...new Set(readyEvents.map((event) => event.orderItemId))]
    const preparingEvents = await this.prismaService.orderItemStatusHistory.findMany({
      where: {
        restaurantId,
        orderItemId: {
          in: orderItemIds,
        },
        toStatus: 'PREPARING',
      },
      select: {
        orderItemId: true,
        occurredAt: true,
      },
    })

    const preparingAtByItemId = new Map<string, Date>()

    for (const event of preparingEvents) {
      const existing = preparingAtByItemId.get(event.orderItemId)

      if (!existing || event.occurredAt < existing) {
        preparingAtByItemId.set(event.orderItemId, event.occurredAt)
      }
    }

    let onTimeCount = 0
    let totalPrepDurationMs = 0
    let prepDurationCount = 0

    for (const event of readyEvents) {
      if (event.occurredAt <= event.orderItem.dueAt) {
        onTimeCount += 1
      }

      const preparingAt = preparingAtByItemId.get(event.orderItemId)

      if (preparingAt && preparingAt <= event.occurredAt) {
        totalPrepDurationMs += event.occurredAt.getTime() - preparingAt.getTime()
        prepDurationCount += 1
      }
    }

    const completedCount = readyEvents.length

    return {
      date,
      completedCount,
      onTimeCount,
      averagePrepMinutes:
        prepDurationCount > 0 ? Math.round((totalPrepDurationMs / prepDurationCount / 60_000) * 10) / 10 : null,
      onTimeRatePct: Math.round((onTimeCount / completedCount) * 1000) / 10,
    }
  }

  findStaffOrders(restaurantId: string, query: StaffOrdersQueryType) {
    const where: Prisma.OrderBatchWhereInput = {
      restaurantId,
      session: {
        status: query.view === 'active' ? 'OPEN' : 'CLOSED',
        ...(query.tableId ? { tableId: query.tableId } : {}),
        ...(query.sessionId ? { id: query.sessionId } : {}),
      },
      ...(query.from || query.to
        ? {
            createdAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    }

    return this.prismaService.orderBatch.findMany({
      where,
      include: staffBatchInclude,
      orderBy: {
        createdAt: 'desc',
      },
      take: 200,
    })
  }
}
