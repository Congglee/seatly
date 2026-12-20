import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import {
  createMenuItemLimitExceededException,
  createStaffLimitExceededException,
  createTableLimitExceededException,
} from './limits.error'
import { DEFAULT_RESTAURANT_LIMITS, type RestaurantLimitsResType } from './limits.model'
import { LimitsRepository } from './limits.repo'

@Injectable()
export class LimitsService {
  constructor(private readonly limitsRepository: LimitsRepository) {}

  withRestaurantLock<T>(restaurantId: string, run: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.limitsRepository.withRestaurantLock(restaurantId, run)
  }

  async getLimits(restaurantId: string): Promise<RestaurantLimitsResType> {
    const [limit, usedTables, usedMenuItems, usedStaff] = await Promise.all([
      this.limitsRepository.findRestaurantLimit(restaurantId),
      this.limitsRepository.countUsedTables(restaurantId),
      this.limitsRepository.countUsedMenuItems(restaurantId),
      this.limitsRepository.countUsedStaff(restaurantId),
    ])

    return {
      limits: {
        maxTables: limit?.maxTables ?? DEFAULT_RESTAURANT_LIMITS.maxTables,
        maxMenuItems: limit?.maxMenuItems ?? DEFAULT_RESTAURANT_LIMITS.maxMenuItems,
        maxStaff: limit?.maxStaff ?? DEFAULT_RESTAURANT_LIMITS.maxStaff,
        usedTables,
        usedMenuItems,
        usedStaff,
      },
    }
  }

  async assertCanActivateTable(tx: Prisma.TransactionClient, restaurantId: string) {
    const limit = await this.limitsRepository.findRestaurantLimitInTransaction(tx, restaurantId)
    const maxTables = limit?.maxTables ?? DEFAULT_RESTAURANT_LIMITS.maxTables
    const usedTables = await this.limitsRepository.countUsedTablesInTransaction(tx, restaurantId)

    if (usedTables >= maxTables) {
      throw createTableLimitExceededException(maxTables)
    }
  }

  async assertCanActivateMenuItem(tx: Prisma.TransactionClient, restaurantId: string) {
    const limit = await this.limitsRepository.findRestaurantLimitInTransaction(tx, restaurantId)
    const maxMenuItems = limit?.maxMenuItems ?? DEFAULT_RESTAURANT_LIMITS.maxMenuItems
    const usedMenuItems = await this.limitsRepository.countUsedMenuItemsInTransaction(tx, restaurantId)

    if (usedMenuItems >= maxMenuItems) {
      throw createMenuItemLimitExceededException(maxMenuItems)
    }
  }

  async assertCanActivateStaff(tx: Prisma.TransactionClient, restaurantId: string) {
    const limit = await this.limitsRepository.findRestaurantLimitInTransaction(tx, restaurantId)
    const maxStaff = limit?.maxStaff ?? DEFAULT_RESTAURANT_LIMITS.maxStaff
    const usedStaff = await this.limitsRepository.countUsedStaffInTransaction(tx, restaurantId)

    if (usedStaff >= maxStaff) {
      throw createStaffLimitExceededException(maxStaff)
    }
  }
}
