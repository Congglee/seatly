import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../shared/services/prisma.service'
import { RefreshTokenRotationConflictError } from './auth.error'

const userProfileSelect = {
  id: true,
  email: true,
  displayName: true,
  avatarUrl: true,
  membership: {
    select: {
      id: true,
      role: true,
      status: true,
      restaurant: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
  },
} as const

@Injectable()
export class AuthRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findUserByEmailForLogin(email: string) {
    return this.prismaService.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        displayName: true,
        passwordHash: true,
        membership: {
          select: {
            id: true,
            role: true,
            status: true,
            restaurant: {
              select: {
                id: true,
                name: true,
                status: true,
              },
            },
          },
        },
      },
    })
  }

  findUserByIdWithMembership(userId: string) {
    return this.prismaService.user.findUnique({
      where: { id: userId },
      select: userProfileSelect,
    })
  }

  updateUserProfile(userId: string, data: { displayName?: string; avatarUrl?: string | null }) {
    return this.prismaService.user.update({
      where: { id: userId },
      data,
      select: userProfileSelect,
    })
  }

  findRefreshTokenByHash(tokenHash: string) {
    return this.prismaService.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            membership: {
              include: {
                restaurant: true,
              },
            },
          },
        },
      },
    })
  }

  createRefreshToken(data: { userId: string; tokenHash: string; expiresAt: Date }) {
    return this.prismaService.refreshToken.create({ data })
  }

  rotateRefreshToken(params: { oldTokenId: string; userId: string; tokenHash: string; expiresAt: Date; now: Date }) {
    // Create the replacement first, then conditionally revoke the old row so only one concurrent refresh can win.
    return this.prismaService.$transaction(async (tx) => {
      const newToken = await tx.refreshToken.create({
        data: {
          userId: params.userId,
          tokenHash: params.tokenHash,
          expiresAt: params.expiresAt,
        },
      })

      const updated = await tx.refreshToken.updateMany({
        where: {
          id: params.oldTokenId,
          userId: params.userId,
          revokedAt: null,
          expiresAt: { gt: params.now },
        },
        data: {
          revokedAt: params.now,
          replacedByTokenId: newToken.id,
        },
      })

      if (updated.count !== 1) {
        throw new RefreshTokenRotationConflictError()
      }

      return newToken
    })
  }

  async revokeRefreshToken(params: { tokenHash: string; userId: string; now: Date }): Promise<boolean> {
    const result = await this.prismaService.refreshToken.updateMany({
      where: {
        tokenHash: params.tokenHash,
        userId: params.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: params.now,
      },
    })

    return result.count === 1
  }
}
