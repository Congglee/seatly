import { Injectable } from '@nestjs/common'
import {
  MAX_VND_AMOUNT,
  type PaymentConfirmationSource,
  type PaymentMethod,
  type ReconciliationStatus,
  type SettlementStatus,
} from '@seatly/shared'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { normalizeGateway, type SepayRuntimeConfig } from '../../shared/payment/sepay-config'
import {
  downgradeWaitingTransactionsForTab,
  finalizeBillTabClose,
  getTabSettlement,
  invalidateActiveTabQrs,
  reconcileSepayTransaction,
  type SepayReconcileOutcome,
  type TabSettlementState,
} from '../../shared/payment/settlement'
import { PrismaService } from '../../shared/services/prisma.service'
import { buildBillVersion } from '../checkout/bill-version.util'
import { parseVietQrBeneficiary } from '../checkout/vietqr.util'
import { SepayDomainError } from './sepay.error'
import type { ParsedSepayPayload } from './sepay-parser'
import type {
  PaymentReviewItemType,
  PaymentReviewListQueryType,
  PaymentReviewListResType,
  ResolvePaymentReviewBodyType,
} from './sepay.model'

const paymentSummarySelect = {
  id: true,
  sessionId: true,
  tabId: true,
  method: true,
  amountDueVnd: true,
  amountReceivedVnd: true,
  reconciliation: true,
  confirmedAt: true,
} as const

export interface IncomingSepayParams {
  restaurantId: string
  config: SepayRuntimeConfig
  payload: ParsedSepayPayload
  lookupTransferCode: string | null
  codeMatches: boolean
  crossTenantCode: boolean
  receivedAt: Date
}

export type IncomingSepayResult =
  | {
      duplicate: true
      transactionId: string | null
    }
  | {
      duplicate: false
      outcome: SepayReconcileOutcome
    }

export interface ResolveReviewRecord {
  id: string
  status: 'APPLIED' | 'DISMISSED'
  sessionId: string | null
  tabId: string | null
  tabStatus: 'OPEN' | 'CLOSED' | null
  sessionStatus: 'OPEN' | 'CLOSED' | null
  orderingPaused: boolean | null
  settlementStatus: SettlementStatus | null
  paymentId: string | null
  payment: {
    id: string
    sessionId: string
    tabId: string
    method: PaymentMethod
    amountDueVnd: number
    amountReceivedVnd: number
    reconciliation: ReconciliationStatus
    confirmedAt: Date
  } | null
  closedAt: Date | null
  sessionClosed: boolean
}

const toReviewOutcome = (params: {
  transactionId: string
  sessionId: string | null
  tabId: string | null
  reasonCode: string
  reviewIds: string[]
  qrInvalidated: boolean
  state: TabSettlementState | null
}): SepayReconcileOutcome => ({
  action: 'REVIEW',
  sessionId: params.sessionId,
  tabId: params.tabId,
  transactionId: params.transactionId,
  reasonCode: params.reasonCode,
  reviewIds: params.reviewIds,
  qrInvalidated: params.qrInvalidated,
  state: params.state,
})

@Injectable()
export class SepayRepository {
  constructor(private readonly prismaService: PrismaService) {}

  async handleIncomingTransaction(params: IncomingSepayParams): Promise<IncomingSepayResult> {
    try {
      return await this.prismaService.$transaction(async (tx) => {
        const qrByCode = params.lookupTransferCode
          ? await tx.paymentQr.findUnique({
              where: {
                transferCode: params.lookupTransferCode,
              },
              select: {
                id: true,
                restaurantId: true,
                sessionId: true,
                tabId: true,
              },
            })
          : null
        const crossTenantCode = Boolean(qrByCode && qrByCode.restaurantId !== params.restaurantId)
        const sameTenantQr = qrByCode && !crossTenantCode ? qrByCode : null

        if (sameTenantQr) {
          await tx.$queryRaw`
            SELECT id FROM sessions
            WHERE id = ${sameTenantQr.sessionId}::uuid
              AND restaurant_id = ${params.restaurantId}::uuid
            FOR UPDATE
          `
        }

        await tx.$queryRaw`
          SELECT id FROM restaurants
          WHERE id = ${params.restaurantId}::uuid
          FOR NO KEY UPDATE
        `

        if (sameTenantQr) {
          await tx.$queryRaw`
            SELECT id FROM payment_qrs
            WHERE id = ${sameTenantQr.id}::uuid
              AND restaurant_id = ${params.restaurantId}::uuid
            FOR UPDATE
          `
        }

        // Compute event times only after row locks are held so a webhook waiting
        // on a concurrent cashier shift close is attributed to the later window.
        const now = new Date()

        const existingByProviderId = await tx.sepayTransaction.findUnique({
          where: {
            providerTransactionId: params.payload.providerTransactionId,
          },
          select: {
            id: true,
          },
        })

        if (existingByProviderId) {
          return {
            duplicate: true,
            transactionId: existingByProviderId.id,
          }
        }

        const qr = sameTenantQr
          ? await tx.paymentQr.findFirst({
              where: {
                id: sameTenantQr.id,
                restaurantId: params.restaurantId,
              },
            })
          : null
        const account = await tx.restaurantPaymentAccount.findUnique({
          where: {
            restaurantId: params.restaurantId,
          },
        })
        const qrBeneficiary = qr ? parseVietQrBeneficiary(qr.payload) : null
        const accountMatched = Boolean(
          account &&
          account.isEnabled &&
          account.bankBin === params.config.bankBin &&
          account.accountNumber === params.payload.accountNumber &&
          normalizeGateway(params.payload.gateway) === normalizeGateway(params.config.gateway) &&
          params.payload.subAccount === '' &&
          (!qr ||
            (qrBeneficiary &&
              qrBeneficiary.bankBin === account.bankBin &&
              qrBeneficiary.accountNumber === account.accountNumber)),
        )

        let reviewReason: string | null = null

        if (!sameTenantQr) {
          reviewReason =
            crossTenantCode || params.crossTenantCode
              ? 'CROSS_TENANT_CODE'
              : params.lookupTransferCode
                ? 'QR_NOT_FOUND'
                : 'UNMATCHED_CODE'
        } else if (!params.codeMatches) {
          reviewReason = 'CODE_MISMATCH'
        }

        const created = await tx.sepayTransaction.create({
          data: {
            restaurantId: params.restaurantId,
            providerTransactionId: params.payload.providerTransactionId,
            amountVnd: params.payload.amountVnd,
            occurredAt: params.payload.occurredAt,
            receivedAt: params.receivedAt,
            gateway: params.payload.gateway,
            accountLast4: params.payload.accountNumber.slice(-4),
            accountMatched,
            transferCode: crossTenantCode ? null : params.lookupTransferCode,
            paymentQrId: sameTenantQr?.id ?? null,
            status: 'REVIEW',
            reasonCode: reviewReason ?? 'RECONCILING',
          },
          select: {
            id: true,
          },
        })

        if (!sameTenantQr || reviewReason) {
          if (sameTenantQr) {
            const qrInvalidated = await invalidateActiveTabQrs(tx, sameTenantQr.tabId, now)
            const state = await getTabSettlement(tx, sameTenantQr.tabId)

            return {
              duplicate: false,
              outcome: toReviewOutcome({
                transactionId: created.id,
                sessionId: sameTenantQr.sessionId,
                tabId: sameTenantQr.tabId,
                reasonCode: reviewReason ?? 'QR_NOT_FOUND',
                reviewIds: [created.id],
                qrInvalidated,
                state,
              }),
            }
          }

          return {
            duplicate: false,
            outcome: toReviewOutcome({
              transactionId: created.id,
              sessionId: null,
              tabId: null,
              reasonCode: reviewReason ?? 'UNMATCHED_CODE',
              reviewIds: [created.id],
              qrInvalidated: false,
              state: null,
            }),
          }
        }

        const existingUnresolved = await tx.$queryRaw<
          Array<{ id: string; status: string; waitingStartedAt: Date | null }>
        >`
          SELECT t.id, t.status::text AS status, t.waiting_started_at AS "waitingStartedAt"
          FROM sepay_transactions t
          INNER JOIN payment_qrs q
            ON q.restaurant_id = t.restaurant_id AND q.id = t.payment_qr_id
          WHERE q.tab_id = ${sameTenantQr.tabId}::uuid
            AND t.status IN ('WAITING_SERVICE', 'REVIEW')
            AND t.id <> ${created.id}::uuid
          ORDER BY t.id
          FOR UPDATE OF t
        `

        if (existingUnresolved.length > 0) {
          const inheritedWaitingStartedAt =
            existingUnresolved.find((row) => row.waitingStartedAt !== null)?.waitingStartedAt ?? null

          await tx.sepayTransaction.update({
            where: {
              id: created.id,
            },
            data: {
              status: 'REVIEW',
              reasonCode: 'MULTIPLE_TRANSFERS',
              waitingStartedAt: inheritedWaitingStartedAt,
            },
          })

          const downgradedIds = await downgradeWaitingTransactionsForTab(tx, sameTenantQr.tabId, 'MULTIPLE_TRANSFERS')
          const qrInvalidated = await invalidateActiveTabQrs(tx, sameTenantQr.tabId, now)
          const state = await getTabSettlement(tx, sameTenantQr.tabId)

          return {
            duplicate: false,
            outcome: toReviewOutcome({
              transactionId: created.id,
              sessionId: sameTenantQr.sessionId,
              tabId: sameTenantQr.tabId,
              reasonCode: 'MULTIPLE_TRANSFERS',
              reviewIds: [...new Set([created.id, ...existingUnresolved.map((row) => row.id), ...downgradedIds])],
              qrInvalidated,
              state,
            }),
          }
        }

        const outcome = await reconcileSepayTransaction({
          tx,
          restaurantId: params.restaurantId,
          transactionId: created.id,
          config: params.config,
          now,
        })

        if (outcome.action === 'REVIEW' && !outcome.reviewIds.includes(created.id)) {
          return {
            duplicate: false,
            outcome: {
              ...outcome,
              reviewIds: [created.id],
            },
          }
        }

        return {
          duplicate: false,
          outcome,
        }
      })
    } catch (error) {
      if (
        isPrismaErrorCode(error, 'P2002') ||
        isConstraintError(error, 'sepay_transactions_provider_transaction_id_key')
      ) {
        const existing = await this.prismaService.sepayTransaction.findUnique({
          where: {
            providerTransactionId: params.payload.providerTransactionId,
          },
          select: {
            id: true,
          },
        })

        return {
          duplicate: true,
          transactionId: existing?.id ?? null,
        }
      }

      throw error
    }
  }

  async listReviews(restaurantId: string, query: PaymentReviewListQueryType): Promise<PaymentReviewListResType> {
    let cursor: { id: string; receivedAt: Date } | null = null

    if (query.cursor) {
      cursor = await this.prismaService.sepayTransaction.findFirst({
        where: {
          id: query.cursor,
          restaurantId,
          status: query.status,
        },
        select: {
          id: true,
          receivedAt: true,
        },
      })

      if (!cursor) {
        return {
          items: [],
          nextCursor: null,
        }
      }
    }

    const rows = await this.prismaService.sepayTransaction.findMany({
      where: {
        restaurantId,
        status: query.status,
        ...(cursor
          ? {
              OR: [{ receivedAt: { lt: cursor.receivedAt } }, { receivedAt: cursor.receivedAt, id: { lt: cursor.id } }],
            }
          : {}),
      },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    })
    const hasMore = rows.length > query.limit
    const page = rows.slice(0, query.limit)
    const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null
    const qrIds = [...new Set(page.map((row) => row.paymentQrId).filter((value): value is string => Boolean(value)))]
    const qrs = qrIds.length
      ? await this.prismaService.paymentQr.findMany({
          where: {
            restaurantId,
            id: { in: qrIds },
          },
          include: {
            tab: {
              include: {
                session: {
                  include: {
                    table: {
                      select: {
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
                  select: {
                    id: true,
                    quantity: true,
                    unitPriceVnd: true,
                    status: true,
                  },
                },
              },
            },
          },
        })
      : []
    const qrById = new Map(qrs.map((qr) => [qr.id, qr]))
    const membershipIds = [
      ...new Set(page.map((row) => row.resolvedByMembershipId).filter((value): value is string => Boolean(value))),
    ]
    const memberships = membershipIds.length
      ? await this.prismaService.membership.findMany({
          where: {
            id: { in: membershipIds },
            restaurantId,
          },
          select: {
            id: true,
            user: {
              select: {
                displayName: true,
              },
            },
          },
        })
      : []
    const membershipNameById = new Map(memberships.map((membership) => [membership.id, membership.user.displayName]))

    const items: PaymentReviewItemType[] = page.map((row) => {
      const qr = row.paymentQrId ? qrById.get(row.paymentQrId) : null
      const tab = qr?.tab ?? null
      const session = tab?.session ?? null
      const billItems = tab?.orderItems ?? []
      const billAmountDueVnd = tab
        ? billItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)
        : null
      const billUnservedItemCount = tab
        ? billItems.filter((item) => item.status !== 'SERVED').reduce((total, item) => total + item.quantity, 0)
        : null

      return {
        id: row.id,
        sessionId: session?.id ?? null,
        tabId: tab?.id ?? null,
        tabLabel: tab?.label ?? null,
        tableName: session?.table.name ?? null,
        sessionStatus: session?.status ?? null,
        billAmountDueVnd,
        billUnservedItemCount,
        billVersion: tab ? buildBillVersion(billItems) : null,
        amountVnd: row.amountVnd.toString(),
        gateway: row.gateway,
        accountLast4: row.accountLast4,
        accountMatched: row.accountMatched,
        transferCode: row.transferCode,
        status: row.status,
        reasonCode: row.reasonCode,
        occurredAt: row.occurredAt.toISOString(),
        receivedAt: row.receivedAt.toISOString(),
        waitingStartedAt: row.waitingStartedAt?.toISOString() ?? null,
        resolvedAt: row.resolvedAt?.toISOString() ?? null,
        resolvedByName: row.resolvedByMembershipId
          ? (membershipNameById.get(row.resolvedByMembershipId) ?? null)
          : null,
        resolutionNote: row.resolutionNote,
      }
    })

    return {
      items,
      nextCursor,
    }
  }

  async resolveReview(params: {
    restaurantId: string
    membershipId: string
    reviewId: string
    body: ResolvePaymentReviewBodyType
  }): Promise<ResolveReviewRecord> {
    const reason = params.body.reason.trim()

    try {
      return await this.prismaService.$transaction(async (tx) => {
        const initial = await tx.sepayTransaction.findFirst({
          where: {
            id: params.reviewId,
            restaurantId: params.restaurantId,
          },
          select: {
            id: true,
            paymentQrId: true,
            status: true,
          },
        })

        if (!initial) {
          throw new SepayDomainError('REVIEW_NOT_FOUND')
        }

        const initialQr = initial.paymentQrId
          ? await tx.paymentQr.findFirst({
              where: {
                id: initial.paymentQrId,
                restaurantId: params.restaurantId,
              },
              select: {
                id: true,
                sessionId: true,
                tabId: true,
              },
            })
          : null

        if (initialQr) {
          await tx.$queryRaw`
            SELECT id FROM sessions
            WHERE id = ${initialQr.sessionId}::uuid
              AND restaurant_id = ${params.restaurantId}::uuid
            FOR UPDATE
          `
        }

        await tx.$queryRaw`
          SELECT id FROM restaurants
          WHERE id = ${params.restaurantId}::uuid
          FOR NO KEY UPDATE
        `

        if (initialQr) {
          await tx.$queryRaw`
            SELECT id FROM payment_qrs
            WHERE id = ${initialQr.id}::uuid
              AND restaurant_id = ${params.restaurantId}::uuid
            FOR UPDATE
          `
        }

        await tx.$queryRaw`
          SELECT id FROM sepay_transactions
          WHERE id = ${params.reviewId}::uuid
            AND restaurant_id = ${params.restaurantId}::uuid
          FOR UPDATE
        `

        const now = new Date()

        const transaction = await tx.sepayTransaction.findFirst({
          where: {
            id: params.reviewId,
            restaurantId: params.restaurantId,
          },
        })

        if (!transaction) {
          throw new SepayDomainError('REVIEW_NOT_FOUND')
        }

        if (transaction.status !== 'REVIEW') {
          throw new SepayDomainError('REVIEW_ALREADY_RESOLVED')
        }

        const qr = transaction.paymentQrId
          ? await tx.paymentQr.findFirst({
              where: {
                id: transaction.paymentQrId,
                restaurantId: params.restaurantId,
              },
              include: {
                tab: {
                  include: {
                    session: {
                      include: {
                        table: {
                          select: {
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
                      select: {
                        id: true,
                        quantity: true,
                        unitPriceVnd: true,
                        status: true,
                      },
                    },
                    payment: {
                      select: {
                        id: true,
                      },
                    },
                  },
                },
              },
            })
          : null
        const tab = qr?.tab ?? null
        const session = tab?.session ?? null

        if (params.body.action === 'DISMISS') {
          await tx.sepayTransaction.update({
            where: {
              id: transaction.id,
            },
            data: {
              status: 'DISMISSED',
              resolvedAt: now,
              resolvedByMembershipId: params.membershipId,
              resolutionNote: reason,
            },
          })

          const state = tab ? await getTabSettlement(tx, tab.id) : null

          return {
            id: transaction.id,
            status: 'DISMISSED',
            sessionId: session?.id ?? null,
            tabId: tab?.id ?? null,
            tabStatus: tab?.status ?? null,
            sessionStatus: session?.status ?? null,
            orderingPaused: state?.orderingPaused ?? null,
            settlementStatus: state?.settlementStatus ?? null,
            paymentId: null,
            payment: null,
            closedAt: null,
            sessionClosed: false,
          }
        }

        if (
          !qr ||
          !tab ||
          !session ||
          session.status !== 'OPEN' ||
          tab.status !== 'OPEN' ||
          transaction.accountMatched !== true ||
          !transaction.paymentQrId ||
          !params.body.billVersion
        ) {
          throw new SepayDomainError('REVIEW_NOT_APPLICABLE')
        }

        if (tab.payment) {
          throw new SepayDomainError('PAYMENT_ALREADY_EXISTS')
        }

        if (params.body.billVersion !== buildBillVersion(tab.orderItems)) {
          throw new SepayDomainError('BILL_CHANGED')
        }

        const amountDueVnd = tab.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

        if (amountDueVnd > MAX_VND_AMOUNT || transaction.amountVnd > BigInt(MAX_VND_AMOUNT)) {
          throw new SepayDomainError('PAYMENT_AMOUNT_LIMIT_EXCEEDED')
        }

        const amountReceivedVnd = Number(transaction.amountVnd)
        const reconciliation: ReconciliationStatus =
          amountReceivedVnd === amountDueVnd ? 'EXACT' : amountReceivedVnd < amountDueVnd ? 'UNDERPAID' : 'OVERPAID'

        const payment = await tx.payment.create({
          data: {
            restaurantId: params.restaurantId,
            sessionId: tab.sessionId,
            tabId: tab.id,
            method: 'VIETQR',
            amountDueVnd,
            amountReceivedVnd,
            reconciliation,
            reconciliationNote: reconciliation === 'EXACT' ? null : reason,
            confirmedAt: now,
            confirmedByMembershipId: params.membershipId,
            confirmationSource: 'MANUAL' satisfies PaymentConfirmationSource,
            sepayTransactionId: transaction.id,
          },
          select: paymentSummarySelect,
        })

        await tx.sepayTransaction.update({
          where: {
            id: transaction.id,
          },
          data: {
            status: 'APPLIED',
            resolvedAt: now,
            resolvedByMembershipId: params.membershipId,
            resolutionNote: reason,
          },
        })

        await invalidateActiveTabQrs(tx, tab.id, now)
        const { sessionClosed } = await finalizeBillTabClose(tx, {
          restaurantId: params.restaurantId,
          sessionId: tab.sessionId,
          tabId: tab.id,
          closeReason: 'PAYMENT_CONFIRMED',
          closeSource: 'MANUAL',
          closedByMembershipId: params.membershipId,
          closedAt: now,
        })
        const updatedTab = await tx.billTab.findUniqueOrThrow({
          where: { id: tab.id },
          select: {
            status: true,
            session: {
              select: {
                status: true,
              },
            },
          },
        })
        const state = await getTabSettlement(tx, tab.id)

        return {
          id: transaction.id,
          status: 'APPLIED',
          sessionId: tab.sessionId,
          tabId: tab.id,
          tabStatus: updatedTab.status,
          sessionStatus: updatedTab.session.status,
          orderingPaused: state.orderingPaused,
          settlementStatus: state.settlementStatus,
          paymentId: payment.id,
          payment,
          closedAt: now,
          sessionClosed,
        }
      })
    } catch (error) {
      if (error instanceof SepayDomainError) {
        throw error
      }

      if (isPrismaErrorCode(error, 'P2002') || isConstraintError(error, 'payments_tab_id_key')) {
        throw new SepayDomainError('PAYMENT_ALREADY_EXISTS')
      }

      throw error
    }
  }
}
