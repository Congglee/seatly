import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../shared/services/prisma.service'
import type { ReportTopDishType } from './reports.model'

const NON_BILLABLE_ITEM_STATUSES = ['CANCELLED', 'REJECTED'] as const
const ACTIVE_KITCHEN_ITEM_STATUSES = ['PENDING', 'ACCEPTED', 'PREPARING'] as const
const TOP_DISH_LIMIT = 5

@Injectable()
export class ReportsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findPaymentsInRange(restaurantId: string, startAt: Date, endAt: Date) {
    return this.prismaService.payment.findMany({
      where: {
        restaurantId,
        confirmedAt: {
          gte: startAt,
          lt: endAt,
        },
      },
      select: {
        amountDueVnd: true,
        amountReceivedVnd: true,
        confirmedAt: true,
        reconciliation: true,
      },
      orderBy: {
        confirmedAt: 'asc',
      },
    })
  }

  countClosedSessions(restaurantId: string, startAt: Date, endAt: Date) {
    return this.prismaService.session.count({
      where: {
        restaurantId,
        status: 'CLOSED',
        closedAt: {
          gte: startAt,
          lt: endAt,
        },
      },
    })
  }

  findAbandonedTabs(restaurantId: string, startAt: Date, endAt: Date) {
    return this.prismaService.billTab.findMany({
      where: {
        restaurantId,
        status: 'CLOSED',
        closeReason: 'ABANDONED_UNPAID',
        closedAt: {
          gte: startAt,
          lt: endAt,
        },
      },
      select: {
        id: true,
        orderItems: {
          where: {
            status: {
              notIn: [...NON_BILLABLE_ITEM_STATUSES],
            },
          },
          select: {
            quantity: true,
            unitPriceVnd: true,
          },
        },
      },
    })
  }

  async findTopDishes(restaurantId: string, startAt: Date, endAt: Date): Promise<ReportTopDishType[]> {
    const groups = await this.prismaService.orderItem.groupBy({
      by: ['menuItemId'],
      where: {
        restaurantId,
        status: {
          notIn: [...NON_BILLABLE_ITEM_STATUSES],
        },
        session: {
          restaurantId,
          status: 'CLOSED',
          closedAt: {
            gte: startAt,
            lt: endAt,
          },
        },
      },
      _sum: {
        quantity: true,
      },
    })

    if (groups.length === 0) {
      return []
    }

    const menuItems = await this.prismaService.menuItem.findMany({
      where: {
        restaurantId,
        id: {
          in: groups.map((group) => group.menuItemId),
        },
      },
      select: {
        id: true,
        name: true,
      },
    })

    const nameByMenuItemId = new Map(menuItems.map((menuItem) => [menuItem.id, menuItem.name]))

    return groups
      .map((group) => ({
        menuItemId: group.menuItemId,
        name: nameByMenuItemId.get(group.menuItemId) ?? '',
        quantity: group._sum.quantity ?? 0,
      }))
      .sort((left, right) => {
        if (right.quantity !== left.quantity) {
          return right.quantity - left.quantity
        }

        return left.name.localeCompare(right.name, 'vi')
      })
      .slice(0, TOP_DISH_LIMIT)
  }

  countOpenSessions(restaurantId: string) {
    return this.prismaService.session.count({
      where: {
        restaurantId,
        status: 'OPEN',
      },
    })
  }

  async sumPendingKitchenItemQuantity(restaurantId: string) {
    const aggregate = await this.prismaService.orderItem.aggregate({
      where: {
        restaurantId,
        status: {
          in: [...ACTIVE_KITCHEN_ITEM_STATUSES],
        },
        session: {
          restaurantId,
          status: 'OPEN',
        },
        tab: {
          status: 'OPEN',
        },
      },
      _sum: {
        quantity: true,
      },
    })

    return aggregate._sum.quantity ?? 0
  }
}
