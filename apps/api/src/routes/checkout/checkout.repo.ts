import { Injectable } from '@nestjs/common'
import { randomBytes } from 'node:crypto'
import type { Prisma } from '../../generated/prisma/client'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { buildBillFingerprint, buildTransferCode } from '../../shared/payment/bill-fingerprint'
import {
  finalizeBillTabClose,
  getTabSettlement,
  hasUnresolvedTabPayment,
  invalidateActiveTabQrs,
} from '../../shared/payment/settlement'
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

const tabBillInclude = {
  session: {
    include: {
      table: {
        select: {
          id: true,
          name: true,
        },
      },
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
} as const satisfies Prisma.BillTabInclude

const qrTabSelect = {
  id: true,
  restaurantId: true,
  sessionId: true,
  number: true,
  label: true,
  status: true,
  paymentReference: true,
  session: {
    select: {
      id: true,
      status: true,
      restaurant: {
        select: {
          status: true,
        },
      },
    },
  },
  paymentQrs: {
    where: {
      invalidatedAt: null,
    },
    orderBy: {
      version: 'desc' as const,
    },
    take: 1,
  },
} satisfies Prisma.BillTabSelect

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

export type CheckoutTabRecord = Prisma.BillTabGetPayload<{
  include: typeof tabBillInclude
}>

export type PaymentRecord = Prisma.PaymentGetPayload<{
  include: typeof paymentInclude
}>

export type QrTabRecord = Prisma.BillTabGetPayload<{
  select: typeof qrTabSelect
}>

export type PaymentQrRecord = Prisma.PaymentQrGetPayload<object>

export type PaymentAccountRecord = Prisma.RestaurantPaymentAccountGetPayload<object>

export type CheckoutCloseRecord = {
  tab: CheckoutTabRecord
  payment: PaymentRecord | null
  closedAt: Date
  closedByName: string | null
  sessionClosed: boolean
  sessionStatus: 'OPEN' | 'CLOSED'
}

const getQrReference = (qr: PaymentQrRecord, tabReference: string) => qr.transferCode ?? tabReference

const calculateAmountDueVnd = (tab: CheckoutTabRecord) =>
  tab.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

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

  findTabBill(restaurantId: string, tabId: string) {
    return this.prismaService.billTab.findFirst({
      where: {
        id: tabId,
        restaurantId,
      },
      include: tabBillInclude,
    })
  }

  findTabWithActiveQr(restaurantId: string | null, tabId: string) {
    return this.prismaService.billTab.findFirst({
      where: {
        id: tabId,
        ...(restaurantId ? { restaurantId } : {}),
      },
      select: qrTabSelect,
    })
  }

  getSettlementState(tabId: string) {
    return getTabSettlement(this.prismaService, tabId)
  }

  findLatestReportedQr(tabId: string) {
    return this.prismaService.paymentQr.findFirst({
      where: {
        tabId,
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
        return { account, invalidatedQrs: [] as Array<{ id: string; sessionId: string; tabId: string }> }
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
          tab: {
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
        INNER JOIN bill_tabs bt
          ON bt.restaurant_id = q.restaurant_id AND bt.id = q.tab_id
        INNER JOIN sessions s
          ON s.id = q.session_id AND s.restaurant_id = q.restaurant_id
        WHERE t.restaurant_id = ${restaurantId}::uuid
          AND s.status = 'OPEN'
          AND bt.status = 'OPEN'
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
          tabId: true,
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

  async ensurePaymentQr(params: { restaurantId: string; tabId: string }) {
    return this.prismaService.$transaction(async (tx) => {
      const tabRef = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        select: {
          sessionId: true,
        },
      })

      if (!tabRef) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions
        WHERE id = ${tabRef.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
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

      const tab = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        include: tabBillInclude,
      })

      if (!tab) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      if (tab.session.status !== 'OPEN') {
        throw new CheckoutDomainError('SESSION_CLOSED')
      }

      if (tab.status !== 'OPEN') {
        throw new CheckoutDomainError('TAB_CLOSED')
      }

      if (await hasUnresolvedTabPayment(tx, tab.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      const amountDueVnd = calculateAmountDueVnd(tab)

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

      const billFingerprint = buildBillFingerprint(tab.orderItems)
      const activeQr = await tx.paymentQr.findFirst({
        where: {
          tabId: tab.id,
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
          tabId: tab.id,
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
          tabId: tab.id,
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
          restaurantId: tab.restaurantId,
          sessionId: tab.sessionId,
          tabId: tab.id,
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

  async reportGuestQrTransfer(tabId: string, qrId: string) {
    return this.prismaService.$transaction(async (tx) => {
      const tabRef = await tx.billTab.findUnique({
        where: {
          id: tabId,
        },
        select: {
          id: true,
          restaurantId: true,
          sessionId: true,
        },
      })

      if (!tabRef) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions WHERE id = ${tabRef.sessionId}::uuid FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      const tab = await tx.billTab.findUnique({
        where: {
          id: tabId,
        },
        select: {
          id: true,
          sessionId: true,
          restaurantId: true,
          status: true,
          paymentReference: true,
          session: {
            select: {
              status: true,
              restaurant: {
                select: {
                  status: true,
                },
              },
            },
          },
        },
      })

      if (!tab) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      if (tab.session.restaurant.status !== 'ACTIVE') {
        throw new CheckoutDomainError('RESTAURANT_SUSPENDED')
      }

      if (tab.session.status !== 'OPEN') {
        throw new CheckoutDomainError('SESSION_CLOSED')
      }

      if (tab.status !== 'OPEN') {
        throw new CheckoutDomainError('TAB_CLOSED')
      }

      if (await hasUnresolvedTabPayment(tx, tab.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      await tx.$queryRaw`
        SELECT id FROM restaurants
        WHERE id = ${tab.restaurantId}::uuid
        FOR NO KEY UPDATE
      `

      const lockedQrs = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM payment_qrs
        WHERE id = ${qrId}::uuid
          AND tab_id = ${tabId}::uuid
          AND restaurant_id = ${tab.restaurantId}::uuid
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

      const paymentReference = getQrReference(qr, tab.paymentReference)

      if (qr.transferReportedAt) {
        return {
          qr,
          restaurantId: tab.restaurantId,
          sessionId: tab.sessionId,
          tabId: tab.id,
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
        restaurantId: tab.restaurantId,
        sessionId: tab.sessionId,
        tabId: tab.id,
        paymentReference,
        changed: true,
      }
    })
  }

  async confirmPayment(params: {
    restaurantId: string
    tabId: string
    membershipId: string
    method: PaymentMethod
    billVersion: string
    amountReceivedVnd: number
    reconciliationNote: string | null
  }): Promise<CheckoutCloseRecord> {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const tabRef = await tx.billTab.findFirst({
          where: {
            id: params.tabId,
            restaurantId: params.restaurantId,
          },
          select: {
            sessionId: true,
          },
        })

        if (!tabRef) {
          throw new CheckoutDomainError('TAB_NOT_FOUND')
        }

        const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM sessions
          WHERE id = ${tabRef.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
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

        const tab = await tx.billTab.findFirst({
          where: {
            id: params.tabId,
            restaurantId: params.restaurantId,
          },
          include: tabBillInclude,
        })

        if (!tab) {
          throw new CheckoutDomainError('TAB_NOT_FOUND')
        }

        if (tab.session.status !== 'OPEN') {
          throw new CheckoutDomainError('SESSION_CLOSED')
        }

        if (tab.status !== 'OPEN') {
          throw new CheckoutDomainError('TAB_CLOSED')
        }

        if (await hasUnresolvedTabPayment(tx, tab.id)) {
          throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
        }

        if (params.billVersion !== buildBillVersion(tab.orderItems)) {
          throw new CheckoutDomainError('BILL_CHANGED')
        }

        const amountDueVnd = calculateAmountDueVnd(tab)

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
            tabId: tab.id,
            invalidatedAt: null,
          },
          orderBy: {
            version: 'desc',
          },
        })

        if (params.method === 'VIETQR') {
          const pendingTransferQr = await tx.paymentQr.findFirst({
            where: {
              tabId: tab.id,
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
            restaurantId: tab.restaurantId,
            sessionId: tab.sessionId,
            tabId: tab.id,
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

        await invalidateActiveTabQrs(tx, tab.id, closedAt)
        const { sessionClosed } = await finalizeBillTabClose(tx, {
          restaurantId: tab.restaurantId,
          sessionId: tab.sessionId,
          tabId: tab.id,
          closeReason: 'PAYMENT_CONFIRMED',
          closeSource: 'MANUAL',
          closedByMembershipId: params.membershipId,
          closedAt,
        })

        const updatedTab = await tx.billTab.findUniqueOrThrow({
          where: {
            id: tab.id,
          },
          include: tabBillInclude,
        })

        return {
          tab: updatedTab,
          payment,
          closedAt,
          closedByName,
          sessionClosed,
          sessionStatus: updatedTab.session.status,
        }
      })
    } catch (error) {
      if (error instanceof CheckoutDomainError) {
        throw error
      }

      if (isConstraintError(error, 'payments_tab_id_key') || isPrismaErrorCode(error, 'P2002')) {
        throw new CheckoutDomainError('PAYMENT_ALREADY_EXISTS')
      }

      throw error
    }
  }

  async abandonTab(params: {
    restaurantId: string
    tabId: string
    membershipId: string
  }): Promise<CheckoutCloseRecord> {
    return this.prismaService.$transaction(async (tx) => {
      const tabRef = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        select: {
          sessionId: true,
        },
      })

      if (!tabRef) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      const lockedSessions = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM sessions
        WHERE id = ${tabRef.sessionId}::uuid AND restaurant_id = ${params.restaurantId}::uuid
        FOR UPDATE
      `

      if (lockedSessions.length === 0) {
        throw new CheckoutDomainError('SESSION_NOT_FOUND')
      }

      const tab = await tx.billTab.findFirst({
        where: {
          id: params.tabId,
          restaurantId: params.restaurantId,
        },
        include: tabBillInclude,
      })

      if (!tab) {
        throw new CheckoutDomainError('TAB_NOT_FOUND')
      }

      if (tab.session.status !== 'OPEN') {
        throw new CheckoutDomainError('SESSION_CLOSED')
      }

      if (tab.status !== 'OPEN') {
        throw new CheckoutDomainError('TAB_CLOSED')
      }

      if (await hasUnresolvedTabPayment(tx, tab.id)) {
        throw new CheckoutDomainError('PAYMENT_UNDER_REVIEW')
      }

      const closedAt = new Date()
      const closedByName = await getClosedByName(tx, params.membershipId)

      await invalidateActiveTabQrs(tx, tab.id, closedAt)
      const { sessionClosed } = await finalizeBillTabClose(tx, {
        restaurantId: tab.restaurantId,
        sessionId: tab.sessionId,
        tabId: tab.id,
        closeReason: 'ABANDONED_UNPAID',
        closeSource: 'MANUAL',
        closedByMembershipId: params.membershipId,
        closedAt,
      })

      const updatedTab = await tx.billTab.findUniqueOrThrow({
        where: {
          id: tab.id,
        },
        include: tabBillInclude,
      })

      return {
        tab: updatedTab,
        payment: null,
        closedAt,
        closedByName,
        sessionClosed,
        sessionStatus: updatedTab.session.status,
      }
    })
  }
}
