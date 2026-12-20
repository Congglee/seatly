import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common'
import { REQUEST_USER_KEY } from '../constants/auth.constant'
import { PrismaService } from '../services/prisma.service'
import { TokenService } from '../services/token.service'
import type { AccessTokenPayload } from '../types/jwt.type'

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly tokenService: TokenService,
    private readonly prismaService: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const accessToken = this.extractAccessTokenFromHeader(request)

    let decodedAccessToken: AccessTokenPayload

    try {
      decodedAccessToken = await this.tokenService.verifyAccessToken(accessToken)
    } catch {
      throw new UnauthorizedException('Error.InvalidAccessToken')
    }

    const membership = await this.prismaService.membership.findUnique({
      where: { id: decodedAccessToken.membershipId },
      select: {
        userId: true,
        restaurantId: true,
        status: true,
        restaurant: {
          select: { status: true },
        },
      },
    })

    if (
      !membership ||
      membership.userId !== decodedAccessToken.userId ||
      membership.restaurantId !== decodedAccessToken.restaurantId
    ) {
      throw new UnauthorizedException('Error.InvalidAccessToken')
    }

    if (membership.status !== 'ACTIVE') {
      throw new ForbiddenException('Error.InactiveMembership')
    }

    if (membership.restaurant.status !== 'ACTIVE') {
      throw new ForbiddenException('Error.RestaurantSuspended')
    }

    request[REQUEST_USER_KEY] = decodedAccessToken
    return true
  }

  private extractAccessTokenFromHeader(request: { headers?: { authorization?: string } }): string {
    const [scheme, token] = request.headers?.authorization?.split(' ') ?? []

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Error.MissingAccessToken')
    }

    return token
  }
}
