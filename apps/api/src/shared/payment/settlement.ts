import { MAX_VND_AMOUNT, type SettlementStatus } from '@seatly/shared'
import type { Prisma } from '../../generated/prisma/client'
import { parseVietQrBeneficiary } from '../../routes/checkout/vietqr.util'
import { buildBillFingerprint } from './bill-fingerprint'
import { normalizeGateway, type SepayRuntimeConfig } from './sepay-config'

type SettlementDb = Prisma.TransactionClient

export interface TabSettlementState {
  settlementStatus: SettlementStatus
  orderingPaused: boolean
}

interface TabUnresolvedRow {
  id: string
  status: string
  waitingStartedAt: Date | null
}

export interface AutoSettlementReviewOutcome {
  action: 'REVIEW'
  sessionId: string | null
  tabId: string | null
  transactionId: string
  reasonCode: string
  reviewIds: string[]
  qrInvalidated: boolean
  state: TabSettlementState | null
}

export interface AutoSettlementWaitingOutcome {
  action: 'WAITING_SERVICE'
  sessionId: string
  tabId: string
  transactionId: string
  reviewIds: string[]
  qrInvalidated: false
  state: TabSettlementState
}

export interface AutoSettlementAppliedOutcome {
  action: 'APPLIED'
  sessionId: string
  tabId: string
  transactionId: string
  payment: {
    id: string
    sessionId: string
    tabId: string
    method: 'VIETQR'
    amountDueVnd: number
    amountReceivedVnd: number
    reconciliation: 'EXACT'
    confirmedAt: Date
  }
  closedAt: Date
  sessionClosed: boolean
  reviewIds: string[]
  qrInvalidated: boolean
  state: TabSettlementState
}

export type SepayReconcileOutcome =
  AutoSettlementReviewOutcome | AutoSettlementWaitingOutcome | AutoSettlementAppliedOutcome

export type FinalDeliveryOutcome =
  | {
      action: 'NONE'
      sessionId: string
      tabId: string
      state: TabSettlementState
    }
  | {
      action: 'REVIEW'
      sessionId: string
      tabId: string
      transactionId: string | null
      reviewIds: string[]
      qrInvalidated: boolean
      state: TabSettlementState
    }
  | AutoSettlementReviewOutcome
  | AutoSettlementWaitingOutcome
  | AutoSettlementAppliedOutcome

const getUnresolvedRows = async (db: SettlementDb, tabId: string) =>
  db.$queryRaw<TabUnresolvedRow[]>`
    SELECT t.id, t.status::text AS status, t.waiting_started_at AS "waitingStartedAt"
    FROM sepay_transactions t
    INNER JOIN payment_qrs q
      ON q.restaurant_id = t.restaurant_id AND q.id = t.payment_qr_id
    WHERE q.tab_id = ${tabId}::uuid
      AND t.status IN ('WAITING_SERVICE', 'REVIEW')
    ORDER BY t.id
  `

export const getTabSettlement = async (db: SettlementDb, tabId: string): Promise<TabSettlementState> => {
  const payment = await db.payment.findUnique({
    where: {
      tabId,
    },
    select: {
      id: true,
    },
  })

  if (payment) {
    return {
      settlementStatus: 'PAID',
      orderingPaused: false,
    }
  }

  const rows = await getUnresolvedRows(db, tabId)
  const settlementStatus: SettlementStatus = rows.some((row) => row.status === 'REVIEW')
    ? 'REVIEW'
    : rows.some((row) => row.status === 'WAITING_SERVICE')
      ? 'WAITING_SERVICE'
      : 'UNCONFIRMED'

  return {
    settlementStatus,
    orderingPaused: rows.some(
      (row) => (row.status === 'WAITING_SERVICE' || row.status === 'REVIEW') && row.waitingStartedAt !== null,
    ),
  }
}

export const hasUnresolvedTabPayment = async (db: SettlementDb, tabId: string) =>
  (await getUnresolvedRows(db, tabId)).length > 0

export const getTabOrderingPaused = async (db: SettlementDb, tabId: string) =>
  (await getTabSettlement(db, tabId)).orderingPaused

export const invalidateActiveTabQrs = async (db: SettlementDb, tabId: string, now: Date) => {
  const result = await db.paymentQr.updateMany({
    where: {
      tabId,
      invalidatedAt: null,
    },
    data: {
      invalidatedAt: now,
    },
  })

  return result.count > 0
}

export const downgradeWaitingTransactionsForTab = async (db: SettlementDb, tabId: string, reasonCode: string) => {
  const updated = await db.$queryRaw<Array<{ id: string }>>`
    UPDATE sepay_transactions AS t
    SET status = 'REVIEW', reason_code = ${reasonCode}
    FROM payment_qrs AS q
    WHERE q.restaurant_id = t.restaurant_id
      AND q.id = t.payment_qr_id
      AND q.tab_id = ${tabId}::uuid
      AND t.status = 'WAITING_SERVICE'
    RETURNING t.id
  `

  return updated.map((row) => row.id)
}

export const finalizeBillTabClose = async (
  db: SettlementDb,
  params: {
    restaurantId: string
    sessionId: string
    tabId: string
    closeReason: 'PAYMENT_CONFIRMED' | 'ABANDONED_UNPAID' | 'VOIDED'
    closeSource: 'MANUAL' | 'SEPAY'
    closedByMembershipId: string | null
    closedAt: Date
    closeNote?: string | null
  },
) => {
  const { restaurantId, sessionId, tabId, closeReason, closeSource, closedByMembershipId, closedAt } = params
  const closeNote = params.closeNote ?? null
  const manualClosedBy = closeSource === 'MANUAL' ? closedByMembershipId : null

  await db.billTab.update({
    where: {
      id: tabId,
    },
    data: {
      status: 'CLOSED',
      closedAt,
      closeReason,
      closeSource,
      closedByMembershipId: manualClosedBy,
      closeNote,
    },
  })

  await db.serviceRequest.updateMany({
    where: {
      restaurantId,
      sessionId,
      tabId,
      status: {
        in: ['PENDING', 'ACKNOWLEDGED'],
      },
    },
    data: {
      status: 'CANCELLED',
      closedAt,
      closedByMembershipId: manualClosedBy,
      updatedAt: closedAt,
    },
  })

  const openTabCount = await db.billTab.count({
    where: {
      restaurantId,
      sessionId,
      status: 'OPEN',
    },
  })

  if (openTabCount > 0) {
    return { sessionClosed: false }
  }

  const tabs = await db.billTab.findMany({
    where: {
      restaurantId,
      sessionId,
    },
    select: {
      closeReason: true,
    },
  })
  const sessionCloseReason = tabs.some((tab) => tab.closeReason === 'PAYMENT_CONFIRMED')
    ? 'PAYMENT_CONFIRMED'
    : 'ABANDONED_UNPAID'

  await db.session.update({
    where: {
      id: sessionId,
    },
    data: {
      status: 'CLOSED',
      closedAt,
      closeReason: sessionCloseReason,
      closeSource,
      closedByMembershipId: manualClosedBy,
      closeNote,
    },
  })

  await db.serviceRequest.updateMany({
    where: {
      restaurantId,
      sessionId,
      status: {
        in: ['PENDING', 'ACKNOWLEDGED'],
      },
    },
    data: {
      status: 'CANCELLED',
      closedAt,
      closedByMembershipId: manualClosedBy,
      updatedAt: closedAt,
    },
  })

  return { sessionClosed: true }
}

const markTransactionReview = async (params: {
  tx: SettlementDb
  transactionId: string
  sessionId: string | null
  tabId: string | null
  reasonCode: string
  now: Date
  previousStatus: string
}) => {
  const { tx, transactionId, sessionId, tabId, reasonCode, now } = params

  await tx.sepayTransaction.update({
    where: {
      id: transactionId,
    },
    data: {
      status: 'REVIEW',
      reasonCode,
      resolvedAt: null,
      resolvedByMembershipId: null,
      resolutionNote: null,
    },
  })

  const qrInvalidated = tabId ? await invalidateActiveTabQrs(tx, tabId, now) : false
  const state = tabId ? await getTabSettlement(tx, tabId) : null

  return {
    action: 'REVIEW' as const,
    sessionId,
    tabId,
    transactionId,
    reasonCode,
    reviewIds: params.previousStatus === 'REVIEW' ? [] : [transactionId],
    qrInvalidated,
    state,
  }
}

// Callers must lock the session, restaurant, QR, and transaction rows before calling this helper.
export const reconcileSepayTransaction = async (params: {
  tx: SettlementDb
  restaurantId: string
  transactionId: string
  config: SepayRuntimeConfig | null
  now: Date
}): Promise<SepayReconcileOutcome> => {
  const { tx, restaurantId, transactionId, config, now } = params
  const transaction = await tx.sepayTransaction.findFirst({
    where: {
      id: transactionId,
      restaurantId,
    },
  })

  if (!transaction) {
    throw new Error('Sepay transaction not found during reconciliation')
  }

  const qr = transaction.paymentQrId
    ? await tx.paymentQr.findFirst({
        where: {
          id: transaction.paymentQrId,
          restaurantId,
        },
      })
    : null
  const sessionId = qr?.sessionId ?? null
  const tabId = qr?.tabId ?? null
  const review = (reasonCode: string) =>
    markTransactionReview({
      tx,
      transactionId,
      sessionId,
      tabId,
      reasonCode,
      now,
      previousStatus: transaction.status,
    })

  if (!qr || !sessionId || !tabId) {
    return review('QR_NOT_FOUND')
  }

  if (!config || config.restaurantId !== restaurantId) {
    return review('SEPAY_CONFIG_UNAVAILABLE')
  }

  const tab = await tx.billTab.findFirst({
    where: {
      id: tabId,
      restaurantId,
    },
    include: {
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
  })

  if (!tab || tab.session.id !== sessionId) {
    return review('SESSION_NOT_FOUND')
  }

  if (tab.session.restaurant.status !== 'ACTIVE') {
    return review('RESTAURANT_SUSPENDED')
  }

  if (tab.status !== 'OPEN') {
    return review('TAB_NOT_OPEN')
  }

  if (tab.session.status !== 'OPEN') {
    return review('SESSION_NOT_OPEN')
  }

  if (tab.payment) {
    return review('PAYMENT_ALREADY_EXISTS')
  }

  if (qr.invalidatedAt) {
    return review('QR_INVALIDATED')
  }

  if (!transaction.accountMatched) {
    return review('ACCOUNT_MISMATCH')
  }

  if (!qr.transferCode || qr.transferCode !== transaction.transferCode) {
    return review('CODE_MISMATCH')
  }

  const billFingerprint = buildBillFingerprint(tab.orderItems)
  const amountDueVnd = tab.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

  if (amountDueVnd <= 0) {
    return review('PAYMENT_QR_AMOUNT_INVALID')
  }

  if (amountDueVnd > MAX_VND_AMOUNT || transaction.amountVnd > BigInt(MAX_VND_AMOUNT)) {
    return review('PAYMENT_AMOUNT_LIMIT_EXCEEDED')
  }

  if (qr.billFingerprint !== billFingerprint) {
    return review('BILL_CHANGED')
  }

  if (qr.amountVnd !== amountDueVnd || transaction.amountVnd !== BigInt(amountDueVnd)) {
    return review('AMOUNT_MISMATCH')
  }

  const account = await tx.restaurantPaymentAccount.findUnique({
    where: {
      restaurantId,
    },
  })

  if (!account || !account.isEnabled) {
    return review('PAYMENT_ACCOUNT_UNAVAILABLE')
  }

  if (account.bankBin !== config.bankBin) {
    return review('ACCOUNT_CONFIG_MISMATCH')
  }

  if (normalizeGateway(transaction.gateway) !== normalizeGateway(config.gateway)) {
    return review('ACCOUNT_MISMATCH')
  }

  const qrBeneficiary = parseVietQrBeneficiary(qr.payload)

  if (
    !qrBeneficiary ||
    qrBeneficiary.bankBin !== account.bankBin ||
    qrBeneficiary.accountNumber !== account.accountNumber
  ) {
    return review('ACCOUNT_MISMATCH')
  }

  const hasUnservedItems = tab.orderItems.some((item) => item.status !== 'SERVED')

  if (hasUnservedItems) {
    await tx.sepayTransaction.update({
      where: {
        id: transaction.id,
      },
      data: {
        status: 'WAITING_SERVICE',
        reasonCode: 'AWAITING_SERVICE',
        waitingStartedAt: transaction.waitingStartedAt ?? now,
        resolvedAt: null,
        resolvedByMembershipId: null,
        resolutionNote: null,
      },
    })

    return {
      action: 'WAITING_SERVICE',
      sessionId,
      tabId,
      transactionId: transaction.id,
      reviewIds: [],
      qrInvalidated: false,
      state: await getTabSettlement(tx, tabId),
    }
  }

  const payment = await tx.payment.create({
    data: {
      restaurantId,
      sessionId,
      tabId,
      method: 'VIETQR',
      amountDueVnd,
      amountReceivedVnd: amountDueVnd,
      reconciliation: 'EXACT',
      reconciliationNote: null,
      confirmedAt: now,
      confirmedByMembershipId: null,
      confirmationSource: 'SEPAY',
      sepayTransactionId: transaction.id,
    },
    select: {
      id: true,
      sessionId: true,
      tabId: true,
      method: true,
      amountDueVnd: true,
      amountReceivedVnd: true,
      reconciliation: true,
      confirmedAt: true,
    },
  })

  await tx.sepayTransaction.update({
    where: {
      id: transaction.id,
    },
    data: {
      status: 'APPLIED',
      reasonCode: null,
      resolvedAt: now,
      resolvedByMembershipId: null,
      resolutionNote: null,
    },
  })

  const qrInvalidated = await invalidateActiveTabQrs(tx, tabId, now)
  const { sessionClosed } = await finalizeBillTabClose(tx, {
    restaurantId,
    sessionId,
    tabId,
    closeReason: 'PAYMENT_CONFIRMED',
    closeSource: 'SEPAY',
    closedByMembershipId: null,
    closedAt: now,
  })

  return {
    action: 'APPLIED',
    sessionId,
    tabId,
    transactionId: transaction.id,
    payment: {
      id: payment.id,
      sessionId: payment.sessionId,
      tabId: payment.tabId,
      method: 'VIETQR',
      amountDueVnd: payment.amountDueVnd,
      amountReceivedVnd: payment.amountReceivedVnd,
      reconciliation: 'EXACT',
      confirmedAt: payment.confirmedAt,
    },
    closedAt: now,
    sessionClosed,
    reviewIds: [],
    qrInvalidated,
    state: await getTabSettlement(tx, tabId),
  }
}

// Callers must lock the session row before invoking this helper. The helper locks
// the restaurant, QR, and transaction rows in the same order used by manual checkout.
export const attemptSettlementOnFinalDelivery = async (params: {
  tx: SettlementDb
  restaurantId: string
  sessionId: string
  tabId: string
  config: SepayRuntimeConfig | null
  now: Date
}): Promise<FinalDeliveryOutcome> => {
  const { tx, restaurantId, sessionId, tabId, config, now } = params

  await tx.$queryRaw`
    SELECT id FROM restaurants
    WHERE id = ${restaurantId}::uuid
    FOR NO KEY UPDATE
  `

  await tx.$queryRaw`
    SELECT id FROM payment_qrs
    WHERE restaurant_id = ${restaurantId}::uuid
      AND tab_id = ${tabId}::uuid
    ORDER BY id
    FOR UPDATE
  `

  const unresolved = await tx.$queryRaw<Array<{ id: string; status: string }>>`
    SELECT t.id, t.status::text AS status
    FROM sepay_transactions t
    WHERE t.restaurant_id = ${restaurantId}::uuid
      AND t.status IN ('WAITING_SERVICE', 'REVIEW')
      AND t.payment_qr_id IN (
        SELECT q.id FROM payment_qrs q
        WHERE q.restaurant_id = ${restaurantId}::uuid
          AND q.tab_id = ${tabId}::uuid
      )
    ORDER BY t.id
    FOR UPDATE
  `

  if (unresolved.length === 0) {
    return {
      action: 'NONE',
      sessionId,
      tabId,
      state: await getTabSettlement(tx, tabId),
    }
  }

  if (unresolved.length > 1 || unresolved.some((row) => row.status === 'REVIEW')) {
    const downgradedIds = await downgradeWaitingTransactionsForTab(tx, tabId, 'MULTIPLE_TRANSFERS')
    const qrInvalidated = await invalidateActiveTabQrs(tx, tabId, now)

    return {
      action: 'REVIEW',
      sessionId,
      tabId,
      transactionId: downgradedIds[0] ?? null,
      reviewIds: [...new Set([...unresolved.map((row) => row.id), ...downgradedIds])],
      qrInvalidated,
      state: await getTabSettlement(tx, tabId),
    }
  }

  const outcome = await reconcileSepayTransaction({
    tx,
    restaurantId,
    transactionId: unresolved[0].id,
    config,
    now,
  })

  if (outcome.action === 'REVIEW') {
    return {
      ...outcome,
      reviewIds: [outcome.transactionId],
    }
  }

  return outcome
}
