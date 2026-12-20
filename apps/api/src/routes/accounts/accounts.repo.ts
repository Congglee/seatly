import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { PrismaService } from '../../shared/services/prisma.service'
import type { MembershipStatusType, StaffAccountRoleType } from './accounts.model'

const accountUserSelect = {
  select: {
    id: true,
    email: true,
    displayName: true,
    avatarUrl: true,
  },
} as const

const accountInclude = {
  user: accountUserSelect,
} as const

export type StaffAccountRecord = Prisma.MembershipGetPayload<{
  include: typeof accountInclude
}>

@Injectable()
export class AccountsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findAccountsByRestaurant(restaurantId: string) {
    return this.prismaService.membership.findMany({
      where: { restaurantId },
      include: accountInclude,
      orderBy: { createdAt: 'asc' },
    })
  }

  findAccountByIdInTransaction(tx: Prisma.TransactionClient, restaurantId: string, id: string) {
    return tx.membership.findFirst({
      where: { id, restaurantId },
      include: accountInclude,
    })
  }

  countActiveOwnersInTransaction(tx: Prisma.TransactionClient, restaurantId: string, excludeMembershipId?: string) {
    return tx.membership.count({
      where: {
        restaurantId,
        role: 'OWNER',
        status: 'ACTIVE',
        ...(excludeMembershipId ? { id: { not: excludeMembershipId } } : {}),
      },
    })
  }

  async createAccountInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      restaurantId: string
      displayName: string
      email: string
      passwordHash: string
      role: StaffAccountRoleType
      avatarUrl?: string | null
    },
  ) {
    const user = await tx.user.create({
      data: {
        email: params.email,
        displayName: params.displayName,
        avatarUrl: params.avatarUrl ?? null,
        passwordHash: params.passwordHash,
      },
      select: { id: true },
    })

    return tx.membership.create({
      data: {
        userId: user.id,
        restaurantId: params.restaurantId,
        role: params.role,
        status: 'ACTIVE',
      },
      include: accountInclude,
    })
  }

  async updateAccountInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      membershipId: string
      userId: string
      displayName?: string
      email?: string
      avatarUrl?: string | null
      passwordHash?: string
      role?: StaffAccountRoleType
      status?: MembershipStatusType
    },
  ) {
    const userData: { displayName?: string; email?: string; avatarUrl?: string | null; passwordHash?: string } = {}

    if (params.displayName !== undefined) userData.displayName = params.displayName

    if (params.email !== undefined) userData.email = params.email

    if (params.avatarUrl !== undefined) userData.avatarUrl = params.avatarUrl

    if (params.passwordHash !== undefined) userData.passwordHash = params.passwordHash

    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: params.userId },
        data: userData,
      })
    }

    const membershipData: { role?: StaffAccountRoleType; status?: MembershipStatusType; updatedAt: Date } = {
      updatedAt: new Date(),
    }

    if (params.role !== undefined) membershipData.role = params.role

    if (params.status !== undefined) membershipData.status = params.status

    return tx.membership.update({
      where: { id: params.membershipId },
      data: membershipData,
      include: accountInclude,
    })
  }

  revokeRefreshTokensInTransaction(tx: Prisma.TransactionClient, userId: string, revokedAt: Date) {
    return tx.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: { revokedAt },
    })
  }
}
