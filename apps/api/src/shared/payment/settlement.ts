import { MAX_VND_AMOUNT, type SettlementStatus } from '@seatly/shared'
import type { Prisma } from '../../generated/prisma/client'
import { parseVietQrBeneficiary } from '../../routes/checkout/vietqr.util'
import { buildBillFingerprint } from './bill-fingerprint'
import { normalizeGateway, type SepayRuntimeConfig } from './sepay-config'

type SettlementDb = Prisma.TransactionClient

export interface SessionSettlementState {
  settlementStatus: SettlementStatus
  orderingPaused: boolean
}

interface SessionUnresolvedRow {
  id: string
  status: string
  waitingStartedAt: Date | null
}

export interface AutoSettlementReviewOutcome {
  action: 'REVIEW'
  sessionId: string | null
  transactionId: string
  reasonCode: string
  reviewIds: string[]
  qrInvalidated: boolean
  state: SessionSettlementState | null
}

export interface AutoSettlementWaitingOutcome {
  action: 'WAITING_SERVICE'
  sessionId: string
  transactionId: string
  reviewIds: string[]
  qrInvalidated: false
  state: SessionSettlementState
}

export interface AutoSettlementAppliedOutcome {
  action: 'APPLIED'
  sessionId: string
  transactionId: string
  payment: {
    id: string
    sessionId: string
    method: 'VIETQR'
    amountDueVnd: number
    amountReceivedVnd: number
    reconciliation: 'EXACT'
    confirmedAt: Date
  }
  closedAt: Date
  reviewIds: string[]
  qrInvalidated: boolean
  state: SessionSettlementState
}

export type SepayReconcileOutcome =
  AutoSettlementReviewOutcome | AutoSettlementWaitingOutcome | AutoSettlementAppliedOutcome

export type FinalDeliveryOutcome =
  | {
      action: 'NONE'
      sessionId: string
      state: SessionSettlementState
    }
  | {
      action: 'REVIEW'
      sessionId: string
      transactionId: string | null
      reviewIds: string[]
      qrInvalidated: boolean
      state: SessionSettlementState
    }
  | AutoSettlementReviewOutcome
  | AutoSettlementWaitingOutcome
  | AutoSettlementAppliedOutcome

const getUnresolvedRows = async (db: SettlementDb, sessionId: string) =>
  db.$queryRaw<SessionUnresolvedRow[]>`
    SELECT t.id, t.status::text AS status, t.waiting_started_at AS "waitingStartedAt"
    FROM sepay_transactions t
    INNER JOIN payment_qrs q
      ON q.restaurant_id = t.restaurant_id AND q.id = t.payment_qr_id
    WHERE q.session_id = ${sessionId}::uuid
      AND t.status IN ('WAITING_SERVICE', 'REVIEW')
    ORDER BY t.id
  `

export const getSessionSettlement = async (db: SettlementDb, sessionId: string): Promise<SessionSettlementState> => {
  const payment = await db.payment.findUnique({
    where: {
      sessionId,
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

  const rows = await getUnresolvedRows(db, sessionId)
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

export const hasUnresolvedSessionPayment = async (db: SettlementDb, sessionId: string) =>
  (await getUnresolvedRows(db, sessionId)).length > 0

export const getSessionOrderingPaused = async (db: SettlementDb, sessionId: string) =>
  (await getSessionSettlement(db, sessionId)).orderingPaused

export const invalidateActiveSessionQrs = async (db: SettlementDb, sessionId: string, now: Date) => {
  const result = await db.paymentQr.updateMany({
    where: {
      sessionId,
      invalidatedAt: null,
    },
    data: {
      invalidatedAt: now,
    },
  })

  return result.count > 0
}

export const downgradeWaitingTransactions = async (db: SettlementDb, sessionId: string, reasonCode: string) => {
  const updated = await db.$queryRaw<Array<{ id: string }>>`
    UPDATE sepay_transactions AS t
    SET status = 'REVIEW', reason_code = ${reasonCode}
    FROM payment_qrs AS q
    WHERE q.restaurant_id = t.restaurant_id
      AND q.id = t.payment_qr_id
      AND q.session_id = ${sessionId}::uuid
      AND t.status = 'WAITING_SERVICE'
    RETURNING t.id
  `

  return updated.map((row) => row.id)
}

const markTransactionReview = async (params: {
  tx: SettlementDb
  transactionId: string
  sessionId: string | null
  reasonCode: string
  now: Date
  previousStatus: string
}) => {
  const { tx, transactionId, sessionId, reasonCode, now } = params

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

  const qrInvalidated = sessionId ? await invalidateActiveSessionQrs(tx, sessionId, now) : false
  const state = sessionId ? await getSessionSettlement(tx, sessionId) : null

  return {
    action: 'REVIEW' as const,
    sessionId,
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
  const review = (reasonCode: string) =>
    markTransactionReview({
      tx,
      transactionId,
      sessionId,
      reasonCode,
      now,
      previousStatus: transaction.status,
    })

  if (!qr || !sessionId) {
    return review('QR_NOT_FOUND')
  }

  if (!config || config.restaurantId !== restaurantId) {
    return review('SEPAY_CONFIG_UNAVAILABLE')
  }

  const session = await tx.session.findFirst({
    where: {
      id: sessionId,
      restaurantId,
    },
    include: {
      restaurant: {
        select: {
          status: true,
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

  if (!session) {
    return review('SESSION_NOT_FOUND')
  }

  if (session.restaurant.status !== 'ACTIVE') {
    return review('RESTAURANT_SUSPENDED')
  }

  if (session.status !== 'OPEN') {
    return review('SESSION_NOT_OPEN')
  }

  if (session.payment) {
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

  const billFingerprint = buildBillFingerprint(session.orderItems)
  const amountDueVnd = session.orderItems.reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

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

  const hasUnservedItems = session.orderItems.some((item) => item.status !== 'SERVED')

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
      transactionId: transaction.id,
      reviewIds: [],
      qrInvalidated: false,
      state: await getSessionSettlement(tx, sessionId),
    }
  }

  const payment = await tx.payment.create({
    data: {
      restaurantId,
      sessionId,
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

  const qrInvalidated = await invalidateActiveSessionQrs(tx, sessionId, now)

  await tx.session.update({
    where: {
      id: sessionId,
    },
    data: {
      status: 'CLOSED',
      closedAt: now,
      closeReason: 'PAYMENT_CONFIRMED',
      closeSource: 'SEPAY',
      closedByMembershipId: null,
      closeNote: null,
    },
  })

  await tx.serviceRequest.updateMany({
    where: {
      sessionId,
      status: {
        in: ['PENDING', 'ACKNOWLEDGED'],
      },
    },
    data: {
      status: 'CANCELLED',
      closedAt: now,
      closedByMembershipId: null,
      updatedAt: now,
    },
  })

  return {
    action: 'APPLIED',
    sessionId,
    transactionId: transaction.id,
    payment: {
      id: payment.id,
      sessionId: payment.sessionId,
      method: 'VIETQR',
      amountDueVnd: payment.amountDueVnd,
      amountReceivedVnd: payment.amountReceivedVnd,
      reconciliation: 'EXACT',
      confirmedAt: payment.confirmedAt,
    },
    closedAt: now,
    reviewIds: [],
    qrInvalidated,
    state: await getSessionSettlement(tx, sessionId),
  }
}

// Callers must lock the session row before invoking this helper. The helper locks
// restaurant, QR, and transaction rows in the same order used by manual checkout.
export const attemptSettlementOnFinalDelivery = async (params: {
  tx: SettlementDb
  restaurantId: string
  sessionId: string
  config: SepayRuntimeConfig | null
  now: Date
}): Promise<FinalDeliveryOutcome> => {
  const { tx, restaurantId, sessionId, config, now } = params

  await tx.$queryRaw`
    SELECT id FROM restaurants
    WHERE id = ${restaurantId}::uuid
    FOR NO KEY UPDATE
  `

  await tx.$queryRaw`
    SELECT id FROM payment_qrs
    WHERE restaurant_id = ${restaurantId}::uuid
      AND session_id = ${sessionId}::uuid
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
          AND q.session_id = ${sessionId}::uuid
      )
    ORDER BY t.id
    FOR UPDATE
  `

  if (unresolved.length === 0) {
    return {
      action: 'NONE',
      sessionId,
      state: await getSessionSettlement(tx, sessionId),
    }
  }

  if (unresolved.length > 1 || unresolved.some((row) => row.status === 'REVIEW')) {
    const downgradedIds = await downgradeWaitingTransactions(tx, sessionId, 'MULTIPLE_TRANSFERS')
    const qrInvalidated = await invalidateActiveSessionQrs(tx, sessionId, now)

    return {
      action: 'REVIEW',
      sessionId,
      transactionId: downgradedIds[0] ?? null,
      reviewIds: [...new Set([...unresolved.map((row) => row.id), ...downgradedIds])],
      qrInvalidated,
      state: await getSessionSettlement(tx, sessionId),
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
