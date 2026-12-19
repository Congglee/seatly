import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { PrismaService } from '../../shared/services/prisma.service'

const itemInclude = {
  category: {
    select: {
      id: true,
      name: true,
    },
  },
  menuOptions: {
    orderBy: [{ sortOrder: 'asc' as const }, { name: 'asc' as const }],
  },
}

@Injectable()
export class MenuRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findCategoriesByRestaurant(restaurantId: string) {
    return this.prismaService.menuCategory.findMany({
      where: { restaurantId },
      include: {
        _count: {
          select: { menuItems: true },
        },
      },
      orderBy: { name: 'asc' },
    })
  }

  findCategoryById(restaurantId: string, id: string) {
    return this.prismaService.menuCategory.findFirst({
      where: { id, restaurantId },
      include: {
        _count: {
          select: { menuItems: true },
        },
      },
    })
  }

  createCategory(data: { restaurantId: string; name: string }) {
    return this.prismaService.menuCategory.create({
      data,
      include: {
        _count: {
          select: { menuItems: true },
        },
      },
    })
  }

  async updateCategory(restaurantId: string, id: string, data: { name: string }) {
    const result = await this.prismaService.menuCategory.updateMany({
      where: { id, restaurantId },
      data,
    })

    if (result.count !== 1) {
      return null
    }

    return this.findCategoryById(restaurantId, id)
  }

  async deleteCategory(restaurantId: string, id: string) {
    const result = await this.prismaService.menuCategory.deleteMany({
      where: { id, restaurantId },
    })

    return result.count === 1
  }

  countItemsInCategory(restaurantId: string, categoryId: string) {
    return this.prismaService.menuItem.count({
      where: { restaurantId, categoryId },
    })
  }

  findItemsByRestaurant(
    restaurantId: string,
    filters: { categoryId?: string; status?: 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN'; search?: string },
  ) {
    return this.prismaService.menuItem.findMany({
      where: {
        restaurantId,
        ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.search
          ? {
              name: {
                contains: filters.search,
                mode: 'insensitive' as const,
              },
            }
          : {}),
      },
      include: itemInclude,
      orderBy: { name: 'asc' },
    })
  }

  findItemById(restaurantId: string, id: string) {
    return this.prismaService.menuItem.findFirst({
      where: { id, restaurantId },
      include: itemInclude,
    })
  }

  findCategoryByIdInTransaction(tx: Prisma.TransactionClient, restaurantId: string, id: string) {
    return tx.menuCategory.findFirst({
      where: { id, restaurantId },
      select: {
        id: true,
        name: true,
      },
    })
  }

  findItemByIdInTransaction(tx: Prisma.TransactionClient, restaurantId: string, id: string) {
    return tx.menuItem.findFirst({
      where: { id, restaurantId },
      include: itemInclude,
    })
  }

  createItemInTransaction(
    tx: Prisma.TransactionClient,
    data: {
      restaurantId: string
      categoryId: string
      name: string
      description: string | null
      imageUrl: string | null
      priceVnd: number
      prepMinutes: number
      status: 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN'
    },
  ) {
    return tx.menuItem.create({
      data,
      include: itemInclude,
    })
  }

  async updateItemInTransaction(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    id: string,
    data: {
      categoryId?: string
      name?: string
      description?: string | null
      imageUrl?: string | null
      priceVnd?: number
      prepMinutes?: number
      status?: 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN'
    },
    expectedStatus?: 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN',
  ) {
    const result = await tx.menuItem.updateMany({
      where: {
        id,
        restaurantId,
        ...(expectedStatus ? { status: expectedStatus } : {}),
      },
      data,
    })

    if (result.count !== 1) {
      return null
    }

    return this.findItemByIdInTransaction(tx, restaurantId, id)
  }

  findOptionsByItem(restaurantId: string, menuItemId: string) {
    return this.prismaService.menuOption.findMany({
      where: { restaurantId, menuItemId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    })
  }

  findOptionByIdInTransaction(tx: Prisma.TransactionClient, restaurantId: string, id: string) {
    return tx.menuOption.findFirst({
      where: { id, restaurantId },
    })
  }

  findMaxOptionSortOrderInTransaction(tx: Prisma.TransactionClient, menuItemId: string) {
    return tx.menuOption.aggregate({
      where: { menuItemId },
      _max: { sortOrder: true },
    })
  }

  createOptionInTransaction(
    tx: Prisma.TransactionClient,
    data: { restaurantId: string; menuItemId: string; name: string; isActive: boolean; sortOrder: number },
  ) {
    return tx.menuOption.create({ data })
  }

  async updateOptionInTransaction(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    id: string,
    data: { name?: string; isActive?: boolean; sortOrder?: number },
  ) {
    const result = await tx.menuOption.updateMany({
      where: { id, restaurantId },
      data,
    })

    if (result.count !== 1) {
      return null
    }

    return this.findOptionByIdInTransaction(tx, restaurantId, id)
  }

  countOptionUsageInTransaction(tx: Prisma.TransactionClient, optionId: string) {
    return tx.orderItemOption.count({
      where: { optionId },
    })
  }

  async deleteOptionInTransaction(tx: Prisma.TransactionClient, restaurantId: string, id: string) {
    const result = await tx.menuOption.deleteMany({
      where: { id, restaurantId },
    })

    return result.count === 1
  }

  findGuestMenu(restaurantId: string) {
    return this.prismaService.menuCategory.findMany({
      where: { restaurantId },
      include: {
        menuItems: {
          where: {
            status: {
              in: ['ACTIVE', 'SOLD_OUT'],
            },
          },
          include: {
            menuOptions: {
              where: { isActive: true },
              orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
            },
          },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    })
  }
}
