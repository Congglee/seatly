import { Injectable } from '@nestjs/common'
import { REPORT_TIME_ZONE } from '@seatly/shared'
import type {
  ReconciliationLedgerQueryType,
  ReconciliationLedgerResType,
  ReconciliationSummaryQueryType,
  ReconciliationSummaryType,
} from './reconciliation.model'
import { ReconciliationRepository } from './reconciliation.repository'

const addDays = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

const toHcmStartOfDay = (dateKey: string) => new Date(`${dateKey}T00:00:00.000+07:00`)

const resolveRange = (query: { from?: string; to?: string }) => {
  if (!query.from || !query.to) {
    return null
  }

  return {
    startAt: toHcmStartOfDay(query.from),
    endAt: toHcmStartOfDay(addDays(query.to, 1)),
  }
}

@Injectable()
export class ReconciliationService {
  constructor(private readonly reconciliationRepository: ReconciliationRepository) {}

  async getSummary(restaurantId: string, query: ReconciliationSummaryQueryType): Promise<ReconciliationSummaryType> {
    const range = resolveRange(query)
    const [payments, pendingTransactions, pendingQrs] = await Promise.all([
      this.reconciliationRepository.findPaymentsForSummary(restaurantId, range),
      this.reconciliationRepository.findPendingSepayTransactions(restaurantId),
      this.reconciliationRepository.findPendingQrs(restaurantId),
    ])

    let amountDueVnd = 0
    let amountReceivedVnd = 0
    let exactCount = 0
    let underpaidCount = 0
    let overpaidCount = 0
    let cashCount = 0
    let cashReceivedVnd = 0
    let transferCount = 0
    let transferReceivedVnd = 0
    let manualCount = 0
    let sepayCount = 0

    for (const payment of payments) {
      amountDueVnd += payment.amountDueVnd
      amountReceivedVnd += payment.amountReceivedVnd

      if (payment.reconciliation === 'EXACT') exactCount += 1

      if (payment.reconciliation === 'UNDERPAID') underpaidCount += 1

      if (payment.reconciliation === 'OVERPAID') overpaidCount += 1

      if (payment.method === 'CASH') {
        cashCount += 1
        cashReceivedVnd += payment.amountReceivedVnd
      } else {
        transferCount += 1
        transferReceivedVnd += payment.amountReceivedVnd
      }

      if (payment.confirmationSource === 'SEPAY') {
        sepayCount += 1
      } else {
        manualCount += 1
      }
    }

    let waitingServiceCount = 0
    let waitingServiceAmountVnd = 0
    let reviewCount = 0
    let reviewAmountVnd = 0

    for (const transaction of pendingTransactions) {
      const amountVnd = Number(transaction.amountVnd)

      if (transaction.status === 'WAITING_SERVICE') {
        waitingServiceCount += 1
        waitingServiceAmountVnd += amountVnd
      } else {
        reviewCount += 1
        reviewAmountVnd += amountVnd
      }
    }

    return {
      range: {
        from: query.from ?? null,
        to: query.to ?? null,
        timeZone: REPORT_TIME_ZONE,
      },
      payments: {
        paymentCount: payments.length,
        amountDueVnd,
        amountReceivedVnd,
        differenceVnd: amountReceivedVnd - amountDueVnd,
        exactCount,
        underpaidCount,
        overpaidCount,
        cashCount,
        cashReceivedVnd,
        transferCount,
        transferReceivedVnd,
        manualCount,
        sepayCount,
      },
      pending: {
        waitingServiceCount,
        waitingServiceAmountVnd,
        reviewCount,
        reviewAmountVnd,
        pendingQrCount: pendingQrs.count,
        pendingQrAmountVnd: pendingQrs.amountVnd,
      },
    }
  }

  getLedger(restaurantId: string, query: ReconciliationLedgerQueryType): Promise<ReconciliationLedgerResType> {
    return this.reconciliationRepository.findLedger(restaurantId, query, resolveRange(query))
  }
}
