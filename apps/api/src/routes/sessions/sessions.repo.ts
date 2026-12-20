import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { getSessionSettlement } from '../../shared/payment/settlement'
import { PrismaService } from '../../shared/services/prisma.service'
import { SessionDomainError } from './sessions.error'

const sessionDetailInclude = {
  restaurant: {
    select: {
      id: true,
      name: true,
      status: true,
      settings: {
        select: {
          sessionWarningMinutes: true,
        },
      },
    },
  },
  table: {
    select: {
      id: true,
      name: true,
      capacity: true,
    },
  },
} as const

const guestTableInclude = {
  restaurant: {
    select: {
      id: true,
      status: true,
    },
  },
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

const generatePaymentReference = () => `SL${randomBytes(6).toString('hex').toUpperCase()}`

@Injectable()
export class SessionsRepository {
  constructor(private readonly prismaService: PrismaService) {}

  getSettlementState(sessionId: string) {
    return getSessionSettlement(this.prismaService, sessionId)
  }

  findSessionById(restaurantId: string | null, id: string) {
    return this.prismaService.session.findFirst({
      where: {
        id,
        ...(restaurantId ? { restaurantId } : {}),
      },
      include: sessionDetailInclude,
    })
  }

  findSessionPaymentResult(sessionId: string) {
    return this.prismaService.session.findUnique({
      where: { id: sessionId },
      include: {
        ...sessionDetailInclude,
        payment: {
          select: {
            method: true,
            amountDueVnd: true,
            amountReceivedVnd: true,
            reconciliation: true,
            confirmedAt: true,
          },
        },
      },
    })
  }

  findTableByQrToken(qrToken: string) {
    return this.prismaService.diningTable.findUnique({
      where: { qrToken },
      include: guestTableInclude,
    })
  }

  async countUnpaidItems(sessionId: string) {
    const result = await this.prismaService.orderItem.aggregate({
      where: {
        sessionId,
        status: {
          notIn: ['CANCELLED', 'REJECTED'],
        },
      },
      _sum: {
        quantity: true,
      },
    })

    return result._sum.quantity ?? 0
  }

  async openOrJoinGuestSession(params: { qrToken: string; guestDisplayName: string | null }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const table = await tx.diningTable.findUnique({
          where: { qrToken: params.qrToken },
          select: { id: true },
        })

        if (!table) {
          throw new SessionDomainError('INVALID_QR')
        }

        // Lock before re-reading table state so session open and table deactivation serialize on one row lock.
        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${table.id}::uuid FOR UPDATE`

        const lockedTable = await tx.diningTable.findUnique({
          where: { id: table.id },
          select: {
            id: true,
            name: true,
            restaurantId: true,
            status: true,
            restaurant: {
              select: {
                status: true,
              },
            },
          },
        })

        if (!lockedTable) {
          throw new SessionDomainError('INVALID_QR')
        }

        if (lockedTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        if (lockedTable.restaurant.status !== 'ACTIVE') {
          throw new SessionDomainError('RESTAURANT_SUSPENDED')
        }

        const openSession = await tx.session.findFirst({
          where: {
            tableId: lockedTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (openSession) {
          return { sessionId: openSession.id }
        }

        const session = await tx.session.create({
          data: {
            restaurantId: lockedTable.restaurantId,
            tableId: lockedTable.id,
            status: 'OPEN',
            guestDisplayName: params.guestDisplayName?.trim() || lockedTable.name.slice(0, 50),
            paymentReference: generatePaymentReference(),
            openedByType: 'GUEST',
            openedByMembershipId: null,
          },
          select: { id: true },
        })

        return { sessionId: session.id }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        const openSession = await this.prismaService.session.findFirst({
          where: {
            table: { qrToken: params.qrToken },
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (openSession) {
          return { sessionId: openSession.id }
        }
      }

      throw error
    }
  }

  async openStaffSession(params: {
    restaurantId: string
    tableId: string
    guestDisplayName: string | null
    openedByType: 'OWNER' | 'EMPLOYEE'
    openedByMembershipId: string
  }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const table = await tx.diningTable.findFirst({
          where: {
            id: params.tableId,
            restaurantId: params.restaurantId,
          },
          select: { id: true },
        })

        if (!table) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        // Lock before re-reading table state so session open and table deactivation serialize on one row lock.
        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${table.id}::uuid FOR UPDATE`

        const lockedTable = await tx.diningTable.findFirst({
          where: {
            id: params.tableId,
            restaurantId: params.restaurantId,
          },
          select: {
            id: true,
            name: true,
            status: true,
          },
        })

        if (!lockedTable) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        if (lockedTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        const openSession = await tx.session.findFirst({
          where: {
            tableId: lockedTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (openSession) {
          throw new SessionDomainError('SESSION_ALREADY_OPEN')
        }

        const session = await tx.session.create({
          data: {
            restaurantId: params.restaurantId,
            tableId: lockedTable.id,
            status: 'OPEN',
            guestDisplayName: params.guestDisplayName?.trim() || lockedTable.name.slice(0, 50),
            paymentReference: generatePaymentReference(),
            openedByType: params.openedByType,
            openedByMembershipId: params.openedByMembershipId,
          },
          select: { id: true },
        })

        return { sessionId: session.id }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        throw new SessionDomainError('SESSION_ALREADY_OPEN')
      }

      throw error
    }
  }

  async updateSessionDisplayName(restaurantId: string, id: string, guestDisplayName: string) {
    const result = await this.prismaService.session.updateMany({
      where: {
        id,
        restaurantId,
        status: 'OPEN',
      },
      data: { guestDisplayName },
    })

    return result.count === 1
  }

  async moveStaffSessionTable(params: {
    restaurantId: string
    sessionId: string
    toTableId: string
    movedByMembershipId: string
  }) {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions
          WHERE id = ${params.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
          FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new SessionDomainError('SESSION_NOT_FOUND')
        }

        const session = await tx.session.findFirst({
          where: {
            id: params.sessionId,
            restaurantId: params.restaurantId,
          },
          include: {
            table: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        })

        if (!session) {
          throw new SessionDomainError('SESSION_NOT_FOUND')
        }

        if (session.status !== 'OPEN') {
          throw new SessionDomainError('SESSION_CLOSED')
        }

        if (params.toTableId === session.tableId) {
          throw new SessionDomainError('SAME_TABLE')
        }

        // Lock both tables in a stable order to serialize with table updates and guest session opens.
        await tx.$queryRaw`
          SELECT id FROM dining_tables
          WHERE restaurant_id = ${params.restaurantId}::uuid
            AND id IN (${session.tableId}::uuid, ${params.toTableId}::uuid)
          ORDER BY id
          FOR UPDATE
        `

        const targetTable = await tx.diningTable.findFirst({
          where: {
            id: params.toTableId,
            restaurantId: params.restaurantId,
          },
          select: {
            id: true,
            name: true,
            status: true,
          },
        })

        if (!targetTable) {
          throw new SessionDomainError('TABLE_NOT_FOUND')
        }

        if (targetTable.status !== 'ACTIVE') {
          throw new SessionDomainError('TABLE_INACTIVE')
        }

        const occupiedSession = await tx.session.findFirst({
          where: {
            tableId: targetTable.id,
            status: 'OPEN',
          },
          select: { id: true },
        })

        if (occupiedSession) {
          throw new SessionDomainError('TABLE_OCCUPIED')
        }

        const movedAt = new Date()
        const previousTable = session.table
        const shouldRenameToTable = session.guestDisplayName === previousTable.name
        const updated = await tx.session.updateMany({
          where: {
            id: session.id,
            restaurantId: params.restaurantId,
            status: 'OPEN',
          },
          data: {
            tableId: targetTable.id,
            ...(shouldRenameToTable ? { guestDisplayName: targetTable.name.slice(0, 50) } : {}),
          },
        })

        if (updated.count !== 1) {
          throw new SessionDomainError('SESSION_CLOSED')
        }

        await tx.sessionTableMove.create({
          data: {
            restaurantId: params.restaurantId,
            sessionId: session.id,
            fromTableId: previousTable.id,
            toTableId: targetTable.id,
            movedAt,
            movedByMembershipId: params.movedByMembershipId,
          },
        })

        return {
          sessionId: session.id,
          fromTableId: previousTable.id,
          fromTableName: previousTable.name,
          toTableId: targetTable.id,
          toTableName: targetTable.name,
          movedAt,
        }
      })
    } catch (error) {
      if (isConstraintError(error, 'sessions_one_open_per_table') || isPrismaErrorCode(error, 'P2002')) {
        throw new SessionDomainError('TABLE_OCCUPIED')
      }

      throw error
    }
  }
}
