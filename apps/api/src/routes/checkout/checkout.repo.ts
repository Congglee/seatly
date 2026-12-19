import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { PrismaService } from '../../shared/services/prisma.service'
import { CheckoutDomainError } from './checkout.error'
import type { ReconciliationStatus } from './checkout.model'

const checkoutSessionInclude = {
  table: {
    select: {
      name: true,
    },
  },
  orderItems: {
    where: {
      status: {
        notIn: ['CANCELLED', 'REJECTED'],
      },
    },
    orderBy: {
      createdAt: 'asc' as const,
    },
    include: {
      options: {
        orderBy: {
          sortOrder: 'asc' as const,
        },
      },
    },
  },
} as const satisfies Prisma.SessionInclude

const paymentInclude = {
  confirmedByMembership: {
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  },
} as const

export type CheckoutSessionRecord = Prisma.SessionGetPayload<{
  include: typeof checkoutSessionInclude
}>

export type PaymentRecord = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude
}>

export type CheckoutCloseRecord = {
  session: CheckoutSessionRecord
  payment: PaymentRecord | null
  closedAt: Date
  closedByName: string
}

const calculateAmountDueVnd = (session: CheckoutSessionRecord) =>
  session.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

const getClosedByName = async (tx: Prisma.TransactionClient, membershipId: string) => {
  const membership = await tx.membership.findUnique({
    where: {
      id: membershipId,
    },
    select: {
      user: {
        select: {
          displayName: true,
        },
      },
    },
  })

  return membership?.user.displayName ?? ''
}

@Injectable()
export class CheckoutRepository {
  constructor(private readonly prismaService: PrismaService) {}

  findSessionBill(restaurantId: string, sessionId: string) {
    return this.prismaService.session.findFirst({
      where: {
        id: sessionId,
        restaurantId,
      },
      include: checkoutSessionInclude,
    })
  }

  async confirmCashPayment(params: {
    restaurantId: string
    sessionId: string
    membershipId: string
    amountReceivedVnd: number
    reconciliationNote: string | null
  }): Promise<CheckoutCloseRecord> {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions
          WHERE id = ${params.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
          FOR UPDATE
        `

        if (lockedSessions.length === 0) {
          throw new CheckoutDomainError('SESSION_NOT_FOUND')
        }

        const session = await tx.session.findUnique({
          where: {
            id: params.sessionId,
          },
          include: checkoutSessionInclude,
        })

        if (!session) {
          throw new CheckoutDomainError('SESSION_NOT_FOUND')
        }

        if (session.status !== 'OPEN') {
          throw new CheckoutDomainError('SESSION_CLOSED')
        }

        const amountDueVnd = calculateAmountDueVnd(session)
        const reconciliation: ReconciliationStatus =
          params.amountReceivedVnd === amountDueVnd
            ? 'EXACT'
            : params.amountReceivedVnd < amountDueVnd
              ? 'UNDERPAID'
              : 'OVERPAID'

        if (reconciliation === 'EXACT' && params.reconciliationNote) {
          throw new CheckoutDomainError('RECONCILIATION_NOTE_NOT_ALLOWED')
        }

        if (reconciliation !== 'EXACT' && !params.reconciliationNote) {
          throw new CheckoutDomainError('RECONCILIATION_NOTE_REQUIRED')
        }

        const closedAt = new Date()
        const closedByName = await getClosedByName(tx, params.membershipId)

        const payment = await tx.payment.create({
          data: {
            restaurantId: session.restaurantId,
            sessionId: session.id,
            method: 'CASH',
            amountDueVnd,
            amountReceivedVnd: params.amountReceivedVnd,
            reconciliation,
            reconciliationNote: reconciliation === 'EXACT' ? null : params.reconciliationNote,
            confirmedAt: closedAt,
            confirmedByMembershipId: params.membershipId,
          },
          include: paymentInclude,
        })

        await tx.session.update({
          where: {
            id: session.id,
          },
          data: {
            status: 'CLOSED',
            closedAt,
            closeReason: 'PAYMENT_CONFIRMED',
            closedByMembershipId: params.membershipId,
            closeNote: null,
          },
        })

        await tx.serviceRequest.updateMany({
          where: {
            sessionId: session.id,
            status: {
              in: ['PENDING', 'ACKNOWLEDGED'],
            },
          },
          data: {
            status: 'CANCELLED',
            closedAt,
            closedByMembershipId: params.membershipId,
            updatedAt: closedAt,
          },
        })

        return {
          session,
          payment,
          closedAt,
          closedByName,
        }
      })
    } catch (error) {
      if (error instanceof CheckoutDomainError) {
        throw error
      }

      if (isConstraintError(error, 'payments_session_id_key') || isPrismaErrorCode(error, 'P2002')) {
        throw new CheckoutDomainError('PAYMENT_ALREADY_EXISTS')
      }

      throw error
    }
  }

  async abandonSession(params: {
    restaurantId: string
    sessionId: string
    membershipId: string
  }): Promise<CheckoutCloseRecord> {
    return this.prismaService.$transaction(async (tx) => {
      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions
        WHERE id = ${params.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      const session = await tx.session.findUnique({
        where: {
          id: params.sessionId,
        },
        include: checkoutSessionInclude,
      })

      if (!session) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      if (session.status !== 'OPEN') {
        throw new CheckoutDomainError('SESSION_CLOSED')
      }

      const closedAt = new Date()
      const closedByName = await getClosedByName(tx, params.membershipId)

      await tx.session.update({
        where: {
          id: session.id,
        },
        data: {
          status: 'CLOSED',
          closedAt,
          closeReason: 'ABANDONED_UNPAID',
          closedByMembershipId: params.membershipId,
          closeNote: null,
        },
      })

      await tx.serviceRequest.updateMany({
        where: {
          sessionId: session.id,
          status: {
            in: ['PENDING', 'ACKNOWLEDGED'],
          },
        },
        data: {
          status: 'CANCELLED',
          closedAt,
          closedByMembershipId: params.membershipId,
          updatedAt: closedAt,
        },
      })

      return {
        session,
        payment: null,
        closedAt,
        closedByName,
      }
    })
  }
}
