import { Injectable } from '@nestjs/common'
import { createHash } from 'node:crypto'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { readSepayConfig } from '../../shared/payment/sepay-config'
import {
  attemptSettlementOnFinalDelivery,
  downgradeWaitingTransactions,
  getSessionOrderingPaused,
  getSessionSettlement,
  invalidateActiveSessionQrs,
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

  findSessionForOrder(sessionId: string) {
    return this.prismaService.session.findUnique({
      where: {
        id: sessionId,
      },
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
    })
  }

  findGuestBatches(sessionId: string) {
    return this.prismaService.orderBatch.findMany({
      where: {
        sessionId,
      },
      include: batchInclude,
      orderBy: {
        createdAt: 'desc',
      },
    })
  }

  async createGuestBatch(sessionId: string, body: CreateOrderBatchBodyType) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions WHERE id = ${sessionId}::uuid FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new OrderDomainError('SESSION_NOT_FOUND')
        }

        const session = await tx.session.findUnique({
          where: {
            id: sessionId,
          },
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
        })

        if (!session) {
          throw new OrderDomainError('SESSION_NOT_FOUND')
        }

        if (session.restaurant.status !== 'ACTIVE') {
          throw new OrderDomainError('RESTAURANT_SUSPENDED')
        }

        if (session.status !== 'OPEN') {
          throw new OrderDomainError('SESSION_CLOSED')
        }

        const existingBatch = await tx.orderBatch.findUnique({
          where: {
            sessionId_idempotencyKey: {
              sessionId: session.id,
              idempotencyKey: body.idempotencyKey,
            },
          },
          include: batchInclude,
        })

        if (existingBatch) {
          return { batch: existingBatch, created: false }
        }

        if (await getSessionOrderingPaused(tx, session.id)) {
          throw new OrderDomainError('ORDERING_PAUSED')
        }

        const menuItemIds = [...new Set(body.items.map((item) => item.menuItemId))]
        const menuItems = await tx.menuItem.findMany({
          where: {
            id: {
              in: menuItemIds,
            },
            restaurantId: session.restaurantId,
          },
          include: {
            menuOptions: true,
          },
        })
        const menuItemById = new Map(menuItems.map((item) => [item.id, item]))
        const submittedAt = new Date()
        const bufferMinutes = session.restaurant.settings?.kitchenBufferMinutes ?? 5
        const existingBillItems = await tx.orderItem.findMany({
          where: {
            sessionId: session.id,
            status: {
              notIn: ['CANCELLED', 'REJECTED'],
            },
          },
          select: {
            quantity: true,
            unitPriceVnd: true,
          },
        })
        let sessionTotalVnd = existingBillItems.reduce((total, item) => total + item.quantity * item.unitPriceVnd, 0)

        const itemCreates = body.items.map((line) => {
          const menuItem = menuItemById.get(line.menuItemId)

          if (!menuItem || menuItem.status !== 'ACTIVE') {
            throw new OrderDomainError('ITEM_UNAVAILABLE')
          }

          sessionTotalVnd += menuItem.priceVnd * line.quantity

          if (sessionTotalVnd > MAX_VND_AMOUNT) {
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
            restaurantId: session.restaurantId,
            sessionId: session.id,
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
                restaurantId: session.restaurantId,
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
            restaurantId: session.restaurantId,
            sessionId: session.id,
            idempotencyKey: body.idempotencyKey,
            createdByMembershipId: null,
            createdAt: submittedAt,
            orderItems: {
              create: itemCreates,
            },
          },
          include: batchInclude,
        })

        await invalidateActiveSessionQrs(tx, session.id, submittedAt)
        await downgradeWaitingTransactions(tx, session.id, 'BILL_CHANGED')

        return { batch, created: true }
      })
    } catch (error) {
      if (error instanceof OrderDomainError) {
        throw error
      }

      if (isConstraintError(error, 'order_batches_session_idempotency_key') || isPrismaErrorCode(error, 'P2002')) {
        const existingBatch = await this.prismaService.orderBatch.findUnique({
          where: {
            sessionId_idempotencyKey: {
              sessionId,
              idempotencyKey: body.idempotencyKey,
            },
          },
          include: batchInclude,
        })

        if (existingBatch) {
          return { batch: existingBatch, created: false }
        }
      }

      throw error
    }
  }

  async transitionItem(params: {
    restaurantId: string
    itemId: string
    expectedSessionId?: string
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
        },
        select: {
          id: true,
          sessionId: true,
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
        },
        include: {
          session: {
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
        await invalidateActiveSessionQrs(tx, item.sessionId, occurredAt)
        reviewIds = await downgradeWaitingTransactions(tx, item.sessionId, 'BILL_CHANGED')
      }

      const sepayConfigResult = readSepayConfig()
      const deliveryOutcome =
        params.toStatus === 'SERVED'
          ? await attemptSettlementOnFinalDelivery({
              tx,
              restaurantId: params.restaurantId,
              sessionId: item.sessionId,
              config: sepayConfigResult.ok ? sepayConfigResult.config : null,
              now: occurredAt,
            })
          : null
      const settlementState =
        deliveryOutcome?.state ?? (billChanged ? await getSessionSettlement(tx, item.sessionId) : null)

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
        fromStatus: item.status,
        billChanged,
        reviewIds,
        deliveryOutcome,
        settlementState,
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
