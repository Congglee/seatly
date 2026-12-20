import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { buildBillFingerprint, buildTransferCode } from '../../shared/payment/bill-fingerprint'
import { getSessionSettlement, hasUnresolvedSessionPayment } from '../../shared/payment/settlement'
import { PrismaService } from '../../shared/services/prisma.service'
import { buildBillVersion } from './bill-version.util'
import { CheckoutDomainError } from './checkout.error'
import {
  MAX_VND_AMOUNT,
  type PaymentMethod,
  type ReconciliationStatus,
  type UpdatePaymentAccountBodyType,
} from './checkout.model'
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
  paymentQrs: {
    where: {
      transferReportedAt: {
        not: null,
      },
    },
    orderBy: {
      version: 'desc' as const,
    },
    take: 1,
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
  closedByName: string | null
}

const getQrReference = (qr: PaymentQrRecord, sessionReference: string) => qr.transferCode ?? sessionReference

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

  getSettlementState(sessionId: string) {
    return getSessionSettlement(this.prismaService, sessionId)
  }

  findLatestReportedQr(sessionId: string) {
    return this.prismaService.paymentQr.findFirst({
      where: {
        sessionId,
        transferReportedAt: {
          not: null,
        },
      },
      orderBy: {
        version: 'desc',
      },
    })
  }

  findPaymentAccount(restaurantId: string) {
    return this.prismaService.restaurantPaymentAccount.findUnique({
      where: {
        restaurantId,
      },
    })
  }

  async upsertPaymentAccount(restaurantId: string, body: UpdatePaymentAccountBodyType) {
    return this.prismaService.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${restaurantId}::uuid
        FOR NO KEY UPDATE
      `

      const existing = await tx.restaurantPaymentAccount.findUnique({
        where: {
          restaurantId,
        },
      })
      const data = {
        bankBin: body.bankBin,
        accountNumber: body.accountNumber,
        accountHolderName: body.accountHolderName,
        isEnabled: body.isEnabled,
      }
      const account = await tx.restaurantPaymentAccount.upsert({
        where: {
          restaurantId,
        },
        update: data,
        create: {
          restaurantId,
          ...data,
        },
      })
      const configurationChanged =
        existing !== null &&
        (existing.bankBin !== data.bankBin ||
          existing.accountNumber !== data.accountNumber ||
          existing.accountHolderName !== data.accountHolderName ||
          existing.isEnabled !== data.isEnabled)

      if (!configurationChanged) {
        return { account, invalidatedQrs: [] as Array<{ id: string; sessionId: string }> }
      }

      const pendingTransferQr = await tx.paymentQr.findFirst({
        where: {
          restaurantId,
          transferReportedAt: {
            not: null,
          },
          session: {
            status: 'OPEN',
          },
        },
        select: {
          id: true,
        },
      })

      if (pendingTransferQr) {
        throw new CheckoutDomainError('PAYMENT_QR_TRANSFER_PENDING')
      }

      const unresolvedSepayTransactions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT t.id
        FROM sepay_transactions t
        INNER JOIN payment_qrs q
          ON q.restaurant_id = t.restaurant_id AND q.id = t.payment_qr_id
        INNER JOIN sessions s
          ON s.id = q.session_id AND s.restaurant_id = q.restaurant_id
        WHERE t.restaurant_id = ${restaurantId}::uuid
          AND s.status = 'OPEN'
          AND t.status IN ('WAITING_SERVICE', 'REVIEW')
        LIMIT 1
      `

      if (unresolvedSepayTransactions.length > 0) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      const activeQrs = await tx.paymentQr.findMany({
        where: {
          restaurantId,
          invalidatedAt: null,
        },
        select: {
          id: true,
          sessionId: true,
        },
      })

      if (activeQrs.length === 0) {
        return { account, invalidatedQrs: activeQrs }
      }

      await tx.paymentQr.updateMany({
        where: {
          restaurantId,
          invalidatedAt: null,
        },
        data: {
          invalidatedAt: new Date(),
        },
      })

      return { account, invalidatedQrs: activeQrs }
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

      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${params.restaurantId}::uuid
        FOR NO KEY UPDATE
      `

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

      if (await hasUnresolvedSessionPayment(tx, session.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      const amountDueVnd = calculateAmountDueVnd(session)

      if (amountDueVnd <= 0) {
        throw new CheckoutDomainError('PAYMENT_QR_AMOUNT_INVALID')
      }

      if (amountDueVnd > MAX_VND_AMOUNT) {
        throw new CheckoutDomainError('PAYMENT_AMOUNT_LIMIT_EXCEEDED')
      }

      const account = await tx.restaurantPaymentAccount.findUnique({
        where: {
          restaurantId: params.restaurantId,
        },
      })

      if (!account || !account.isEnabled) {
        throw new CheckoutDomainError('PAYMENT_ACCOUNT_UNAVAILABLE')
      }

      const billFingerprint = buildBillFingerprint(session.orderItems)
      const activeQr = await tx.paymentQr.findFirst({
        where: {
          sessionId: session.id,
          invalidatedAt: null,
        },
        orderBy: {
          version: 'desc',
        },
      })
      const reusablePayload =
        activeQr?.transferCode !== null && activeQr?.transferCode !== undefined
          ? buildVietQrPayload({
              bankBin: account.bankBin,
              accountNumber: account.accountNumber,
              accountHolderName: account.accountHolderName,
              amountVnd: amountDueVnd,
              paymentReference: activeQr.transferCode,
            })
          : null

      if (
        activeQr &&
        activeQr.transferCode &&
        activeQr.billFingerprint === billFingerprint &&
        activeQr.amountVnd === amountDueVnd &&
        reusablePayload === activeQr.payload
      ) {
        return {
          qr: activeQr,
          paymentReference: activeQr.transferCode,
          created: false,
        }
      }

      const pendingTransferQr = await tx.paymentQr.findFirst({
        where: {
          sessionId: session.id,
          transferReportedAt: {
            not: null,
          },
        },
        select: {
          id: true,
        },
      })

      if (pendingTransferQr) {
        throw new CheckoutDomainError('PAYMENT_QR_TRANSFER_PENDING')
      }

      const invalidatedAt = new Date()

      if (activeQr) {
        await tx.paymentQr.update({
          where: {
            id: activeQr.id,
          },
          data: {
            invalidatedAt,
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
      let transferCode: string | null = null

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = buildTransferCode(randomBytes(6).toString('hex'))
        const existingCode = await tx.paymentQr.findUnique({
          where: {
            transferCode: candidate,
          },
          select: {
            id: true,
          },
        })

        if (!existingCode) {
          transferCode = candidate
          break
        }
      }

      if (!transferCode) {
        throw new Error('Unable to generate a unique transfer code')
      }

      const payload = buildVietQrPayload({
        bankBin: account.bankBin,
        accountNumber: account.accountNumber,
        accountHolderName: account.accountHolderName,
        amountVnd: amountDueVnd,
        paymentReference: transferCode,
      })
      const qr = await tx.paymentQr.create({
        data: {
          restaurantId: session.restaurantId,
          sessionId: session.id,
          version,
          amountVnd: amountDueVnd,
          payload,
          transferCode,
          billFingerprint,
        },
      })

      return {
        qr,
        paymentReference: transferCode,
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

      if (await hasUnresolvedSessionPayment(tx, session.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${session.restaurantId}::uuid
        FOR NO KEY UPDATE
      `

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

      const paymentReference = getQrReference(qr, session.paymentReference)

      if (qr.transferReportedAt) {
        return {
          qr,
          restaurantId: session.restaurantId,
          paymentReference,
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
        paymentReference,
        changed: true,
      }
    })
  }

  async confirmPayment(params: {
    restaurantId: string
    sessionId: string
    membershipId: string
    method: PaymentMethod
    billVersion: string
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

        await tx.$queryRaw`
          SELECT id FROM restaurants
          WHERE id = ${params.restaurantId}::uuid
          FOR NO KEY UPDATE
        `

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

        if (await hasUnresolvedSessionPayment(tx, session.id)) {
          throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
        }

        if (params.billVersion !== buildBillVersion(session.orderItems)) {
          throw new CheckoutDomainError('BILL_CHANGED')
        }

        const amountDueVnd = calculateAmountDueVnd(session)

        if (amountDueVnd > MAX_VND_AMOUNT) {
          throw new CheckoutDomainError('PAYMENT_AMOUNT_LIMIT_EXCEEDED')
        }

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
          const pendingTransferQr = await tx.paymentQr.findFirst({
            where: {
              sessionId: session.id,
              transferReportedAt: {
                not: null,
              },
            },
            select: {
              id: true,
            },
          })

          if (!activeQr && !pendingTransferQr) {
            throw new CheckoutDomainError('PAYMENT_QR_REQUIRED')
          }

          if (activeQr && activeQr.amountVnd !== amountDueVnd && !pendingTransferQr) {
            throw new CheckoutDomainError('PAYMENT_QR_INVALID')
          }

          const account = await tx.restaurantPaymentAccount.findUnique({
            where: {
              restaurantId: params.restaurantId,
            },
          })

          if (!account || !account.isEnabled) {
            throw new CheckoutDomainError('PAYMENT_ACCOUNT_UNAVAILABLE')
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
            confirmationSource: 'MANUAL',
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
            closeSource: 'MANUAL',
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

      if (await hasUnresolvedSessionPayment(tx, session.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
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
          closeSource: 'MANUAL',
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
