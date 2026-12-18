import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../shared/services/prisma.service'

const tableInclude = {
  sessions: {
    where: { status: 'OPEN' as const },
    select: {
      id: true,
      guestDisplayName: true,
      openedAt: true,
    },
    orderBy: { openedAt: 'desc' as const },
    take: 1,
  },
} as const

@Injectable()
export class TablesRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findRestaurantSetting(restaurantId: string) {
    return this.prismaService.restaurantSetting.findUnique({
      where: { restaurantId },
      select: { sessionWarningMinutes: true },
    })
  }

  findTablesByRestaurant(restaurantId: string) {
    return this.prismaService.diningTable.findMany({
      where: { restaurantId },
      include: tableInclude,
      orderBy: { name: 'asc' },
    })
  }

  findTableById(restaurantId: string, id: string) {
    return this.prismaService.diningTable.findFirst({
      where: { id, restaurantId },
      include: tableInclude,
    })
  }

  findActiveTableByName(restaurantId: string, name: string, excludeId?: string) {
    return this.prismaService.diningTable.findFirst({
      where: {
        restaurantId,
        status: 'ACTIVE',
        name: {
          equals: name,
          mode: 'insensitive',
        },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    })
  }

  createTable(data: {
    restaurantId: string
    name: string
    capacity: number | null
    qrToken: string
    status: 'ACTIVE' | 'INACTIVE'
  }) {
    return this.prismaService.diningTable.create({
      data,
      include: tableInclude,
    })
  }

  async updateTable(
    restaurantId: string,
    id: string,
    data: { name?: string; capacity?: number | null; status?: 'ACTIVE' | 'INACTIVE' },
  ) {
    const result = await this.prismaService.diningTable.updateMany({
      where: { id, restaurantId },
      data,
    })

    if (result.count !== 1) {
      return null
    }

    return this.findTableById(restaurantId, id)
  }
}
