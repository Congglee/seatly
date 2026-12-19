import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../shared/services/prisma.service'
import { TokenService } from '../../shared/services/token.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { InactiveMembershipException, RestaurantSuspendedException } from '../auth/auth.error'
import type { RealtimeTokenResType } from './realtime.model'

@Injectable()
export class RealtimeService {
  constructor(
    private readonly tokenService: TokenService,
    private readonly prismaService: PrismaService,
  ) {}

  async createStaffToken(user: AccessTokenPayload): Promise<RealtimeTokenResType> {
    const membership = await this.prismaService.membership.findUnique({
      where: {
        id: user.membershipId,
      },
      select: {
        id: true,
        userId: true,
        restaurantId: true,
        role: true,
        status: true,
        restaurant: {
          select: {
            status: true,
          },
        },
      },
    })

    if (
      !membership ||
      membership.userId !== user.userId ||
      membership.restaurantId !== user.restaurantId ||
      membership.role !== user.role ||
      membership.status !== 'ACTIVE'
    ) {
      throw InactiveMembershipException
    }

    if (membership.restaurant.status !== 'ACTIVE') {
      throw RestaurantSuspendedException
    }

    return this.tokenService.signRealtimeToken({
      role: user.role,
      restaurantId: user.restaurantId,
      membershipId: user.membershipId,
    })
  }
}
