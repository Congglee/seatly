import { Injectable } from '@nestjs/common'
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

  createItem(data: {
    restaurantId: string
    categoryId: string
    name: string
    description: string | null
    imageUrl: string | null
    priceVnd: number
    prepMinutes: number
    status: 'ACTIVE' | 'SOLD_OUT' | 'HIDDEN'
  }) {
    return this.prismaService.menuItem.create({
      data,
      include: itemInclude,
    })
  }

  async updateItem(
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
    const result = await this.prismaService.menuItem.updateMany({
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

    return this.findItemById(restaurantId, id)
  }

  findOptionsByItem(restaurantId: string, menuItemId: string) {
    return this.prismaService.menuOption.findMany({
      where: { restaurantId, menuItemId },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    })
  }

  findOptionById(restaurantId: string, id: string) {
    return this.prismaService.menuOption.findFirst({
      where: { id, restaurantId },
    })
  }

  findMaxOptionSortOrder(menuItemId: string) {
    return this.prismaService.menuOption.aggregate({
      where: { menuItemId },
      _max: { sortOrder: true },
    })
  }

  createOption(data: { restaurantId: string; menuItemId: string; name: string; isActive: boolean; sortOrder: number }) {
    return this.prismaService.menuOption.create({ data })
  }

  async updateOption(
    restaurantId: string,
    id: string,
    data: { name?: string; isActive?: boolean; sortOrder?: number },
  ) {
    const result = await this.prismaService.menuOption.updateMany({
      where: { id, restaurantId },
      data,
    })

    if (result.count !== 1) {
      return null
    }

    return this.findOptionById(restaurantId, id)
  }

  countOptionUsage(optionId: string) {
    return this.prismaService.orderItemOption.count({
      where: { optionId },
    })
  }

  async deleteOption(restaurantId: string, id: string) {
    const result = await this.prismaService.menuOption.deleteMany({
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
