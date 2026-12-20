import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { PrismaService } from '../../shared/services/prisma.service'

@Injectable()
export class LimitsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  withRestaurantLock<T>(restaurantId: string, run: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prismaService.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${restaurantId}::uuid
        FOR NO KEY UPDATE
      `
      return run(tx)
    })
  }

  findRestaurantLimit(restaurantId: string) {
    return this.prismaService.restaurantLimit.findUnique({
      where: { restaurantId },
      select: {
        maxTables: true,
        maxMenuItems: true,
        maxStaff: true,
      },
    })
  }

  countUsedTables(restaurantId: string) {
    return this.prismaService.diningTable.count({
      where: {
        restaurantId,
        status: {
          not: 'INACTIVE',
        },
      },
    })
  }

  countUsedMenuItems(restaurantId: string) {
    return this.prismaService.menuItem.count({
      where: {
        restaurantId,
        status: {
          not: 'HIDDEN',
        },
      },
    })
  }

  countUsedStaff(restaurantId: string) {
    return this.prismaService.membership.count({
      where: {
        restaurantId,
        status: 'ACTIVE',
        role: {
          in: ['EMPLOYEE', 'KITCHEN'],
        },
      },
    })
  }

  findRestaurantLimitInTransaction(tx: Prisma.TransactionClient, restaurantId: string) {
    return tx.restaurantLimit.findUnique({
      where: { restaurantId },
      select: {
        maxTables: true,
        maxMenuItems: true,
        maxStaff: true,
      },
    })
  }

  countUsedTablesInTransaction(tx: Prisma.TransactionClient, restaurantId: string) {
    return tx.diningTable.count({
      where: {
        restaurantId,
        status: {
          not: 'INACTIVE',
        },
      },
    })
  }

  countUsedMenuItemsInTransaction(tx: Prisma.TransactionClient, restaurantId: string) {
    return tx.menuItem.count({
      where: {
        restaurantId,
        status: {
          not: 'HIDDEN',
        },
      },
    })
  }

  countUsedStaffInTransaction(tx: Prisma.TransactionClient, restaurantId: string) {
    return tx.membership.count({
      where: {
        restaurantId,
        status: 'ACTIVE',
        role: {
          in: ['EMPLOYEE', 'KITCHEN'],
        },
      },
    })
  }
}
