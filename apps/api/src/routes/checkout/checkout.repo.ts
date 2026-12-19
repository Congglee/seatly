import { Injectable } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { PrismaService } from '../../shared/services/prisma.service'
import { CheckoutDomainError } from './checkout.error'
import type { PaymentMethod, ReconciliationStatus, UpdatePaymentAccountBodyType } from './checkout.model'
import { buildVietQrPayload } from './vietqr.util'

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

const qrSessionSelect = {
  id: true,
  restaurantId: true,
  status: true,
  paymentReference: true,
  restaurant: {
    select: {
      status: true,
    },
  },
  paymentQrs: {
    where: {
      invalidatedAt: null,
    },
    orderBy: {
      version: 'desc',
    },
    take: 1,
  },
} satisfies Prisma.SessionSelect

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

export type QrSessionRecord = Prisma.SessionGetPayload<{
  select: typeof qrSessionSelect
}>

export type PaymentQrRecord = Prisma.PaymentQrGetPayload<object>

export type PaymentAccountRecord = Prisma.RestaurantPaymentAccountGetPayload<object>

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

  findSessionWithActiveQr(restaurantId: string | null, sessionId: string) {
    return this.prismaService.session.findFirst({
      where: {
        id: sessionId,
        ...(restaurantId ? { restaurantId } : {}),
      },
      select: qrSessionSelect,
    })
  }

  findPaymentAccount(restaurantId: string) {
    return this.prismaService.restaurantPaymentAccount.findUnique({
      where: {
        restaurantId,
      },
    })
  }

  upsertPaymentAccount(restaurantId: string, body: UpdatePaymentAccountBodyType) {
    const data = {
      bankBin: body.bankBin,
      accountNumber: body.accountNumber,
      accountHolderName: body.accountHolderName,
      isEnabled: body.isEnabled,
    }

    return this.prismaService.restaurantPaymentAccount.upsert({
      where: {
        restaurantId,
      },
      update: data,
      create: {
        restaurantId,
        ...data,
      },
    })
  }

  async ensurePaymentQr(params: { restaurantId: string; sessionId: string }) {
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

      const amountDueVnd = calculateAmountDueVnd(session)

      if (amountDueVnd <= 0) {
        throw new CheckoutDomainError('PAYMENT_QR_AMOUNT_INVALID')
      }

      const activeQr = await tx.paymentQr.findFirst({
        where: {
          sessionId: session.id,
          invalidatedAt: null,
        },
        orderBy: {
          version: 'desc',
        },
      })

      if (activeQr && activeQr.amountVnd === amountDueVnd) {
        return {
          qr: activeQr,
          paymentReference: session.paymentReference,
          created: false,
        }
      }

      const account = await tx.restaurantPaymentAccount.findUnique({
        where: {
          restaurantId: params.restaurantId,
        },
      })

      if (!account || !account.isEnabled) {
        throw new CheckoutDomainError('PAYMENT_ACCOUNT_UNAVAILABLE')
      }

      if (activeQr) {
        await tx.paymentQr.update({
          where: {
            id: activeQr.id,
          },
          data: {
            invalidatedAt: new Date(),
          },
        })
      }

      const latestQr = await tx.paymentQr.findFirst({
        where: {
          sessionId: session.id,
        },
        orderBy: {
          version: 'desc',
        },
        select: {
          version: true,
        },
      })
      const version = (latestQr?.version ?? 0) + 1
      const payload = buildVietQrPayload({
        bankBin: account.bankBin,
        accountNumber: account.accountNumber,
        accountHolderName: account.accountHolderName,
        amountVnd: amountDueVnd,
        paymentReference: session.paymentReference,
      })

      const qr = await tx.paymentQr.create({
        data: {
          restaurantId: session.restaurantId,
          sessionId: session.id,
          version,
          amountVnd: amountDueVnd,
          payload,
        },
      })

      return {
        qr,
        paymentReference: session.paymentReference,
        created: true,
      }
    })
  }

  async reportGuestQrTransfer(sessionId: string, qrId: string) {
    return this.prismaService.$transaction(async (tx) => {
      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      const session = await tx.session.findUnique({
        where: {
          id: sessionId,
        },
        select: {
          id: true,
          restaurantId: true,
          status: true,
          paymentReference: true,
          restaurant: {
            select: {
              status: true,
            },
          },
        },
      })

      if (!session) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      if (session.restaurant.status !== 'ACTIVE') {
        throw new CheckoutDomainError('RESTAURANT_SUSPENDED')
      }

      if (session.status !== 'OPEN') {
        throw new CheckoutDomainError('SESSION_CLOSED')
      }

      const lockedQrs = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM payment_qrs
        WHERE id = ${qrId}::uuid
          AND session_id = ${sessionId}::uuid
          AND restaurant_id = ${session.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedQrs.length === 0) {
        throw new CheckoutDomainError('PAYMENT_QR_NOT_FOUND')
      }

      const qr = await tx.paymentQr.findUniqueOrThrow({
        where: {
          id: qrId,
        },
      })

      if (qr.invalidatedAt) {
        throw new CheckoutDomainError('PAYMENT_QR_NOT_FOUND')
      }

      if (qr.transferReportedAt) {
        return {
          qr,
          restaurantId: session.restaurantId,
          paymentReference: session.paymentReference,
          changed: false,
        }
      }

      const updated = await tx.paymentQr.update({
        where: {
          id: qr.id,
        },
        data: {
          transferReportedAt: new Date(),
        },
      })

      return {
        qr: updated,
        restaurantId: session.restaurantId,
        paymentReference: session.paymentReference,
        changed: true,
      }
    })
  }

  async confirmPayment(params: {
    restaurantId: string
    sessionId: string
    membershipId: string
    method: PaymentMethod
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

        const activeQr = await tx.paymentQr.findFirst({
          where: {
            sessionId: session.id,
            invalidatedAt: null,
          },
          orderBy: {
            version: 'desc',
          },
        })

        if (params.method === 'VIETQR') {
          if (!activeQr) {
            throw new CheckoutDomainError('PAYMENT_QR_REQUIRED')
          }

          if (activeQr.amountVnd !== amountDueVnd) {
            throw new CheckoutDomainError('PAYMENT_QR_INVALID')
          }
        }

        const closedAt = new Date()
        const closedByName = await getClosedByName(tx, params.membershipId)

        const payment = await tx.payment.create({
          data: {
            restaurantId: session.restaurantId,
            sessionId: session.id,
            method: params.method,
            amountDueVnd,
            amountReceivedVnd: params.amountReceivedVnd,
            reconciliation,
            reconciliationNote: reconciliation === 'EXACT' ? null : params.reconciliationNote,
            confirmedAt: closedAt,
            confirmedByMembershipId: params.membershipId,
          },
          include: paymentInclude,
        })

        await tx.paymentQr.updateMany({
          where: {
            sessionId: session.id,
            invalidatedAt: null,
          },
          data: {
            invalidatedAt: closedAt,
          },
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

      await tx.paymentQr.updateMany({
        where: {
          sessionId: session.id,
          invalidatedAt: null,
        },
        data: {
          invalidatedAt: closedAt,
        },
      })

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
