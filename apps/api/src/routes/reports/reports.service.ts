import { Injectable } from '@nestjs/common'
import { ReportsRepository } from './reports.repo'
import {
  REPORT_TIME_ZONE,
  reportReconciliationStatusValues,
  type ReportDailyRevenueType,
  type ReportOverviewQueryType,
  type ReportOverviewType,
  type ReportReconciliationRowType,
  type ReportReconciliationStatusType,
} from './reports.model'

const hcmDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: REPORT_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const formatHcmDate = (date: Date) => {
  const parts = hcmDateFormatter.formatToParts(date)
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

const addDays = (dateKey: string, days: number) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

const toHcmStartOfDay = (dateKey: string) => new Date(`${dateKey}T00:00:00.000+07:00`)

const enumerateDateKeys = (from: string, to: string) => {
  const dateKeys: string[] = []
  let current = from

  while (current <= to) {
    dateKeys.push(current)
    current = addDays(current, 1)
  }

  return dateKeys
}

@Injectable()
export class ReportsService {
  constructor(private readonly reportsRepository: ReportsRepository) {}

  async getOverview(restaurantId: string, query: ReportOverviewQueryType): Promise<ReportOverviewType> {
    const startAt = toHcmStartOfDay(query.from)
    const endAt = toHcmStartOfDay(addDays(query.to, 1))

    const [payments, closedSessionCount, abandonedSessions, topDishes, openSessionCount, pendingItemCount] =
      await Promise.all([
        this.reportsRepository.findPaymentsInRange(restaurantId, startAt, endAt),
        this.reportsRepository.countClosedSessions(restaurantId, startAt, endAt),
        this.reportsRepository.findAbandonedSessions(restaurantId, startAt, endAt),
        this.reportsRepository.findTopDishes(restaurantId, startAt, endAt),
        this.reportsRepository.countOpenSessions(restaurantId),
        this.reportsRepository.sumPendingKitchenItemQuantity(restaurantId),
      ])

    const dailyRevenueByDate = new Map<string, ReportDailyRevenueType>()
    const reconciliationByStatus = new Map<
      ReportReconciliationStatusType,
      { sessionCount: number; amountDueVnd: number; amountReceivedVnd: number }
    >(
      reportReconciliationStatusValues.map((status) => [
        status,
        {
          sessionCount: 0,
          amountDueVnd: 0,
          amountReceivedVnd: 0,
        },
      ]),
    )

    let revenueVnd = 0

    for (const payment of payments) {
      revenueVnd += payment.amountReceivedVnd

      const dateKey = formatHcmDate(payment.confirmedAt)
      const daily = dailyRevenueByDate.get(dateKey) ?? {
        date: dateKey,
        revenueVnd: 0,
        paidSessionCount: 0,
      }
      daily.revenueVnd += payment.amountReceivedVnd
      daily.paidSessionCount += 1
      dailyRevenueByDate.set(dateKey, daily)

      const reconciliation = reconciliationByStatus.get(payment.reconciliation)

      if (reconciliation) {
        reconciliation.sessionCount += 1
        reconciliation.amountDueVnd += payment.amountDueVnd
        reconciliation.amountReceivedVnd += payment.amountReceivedVnd
      }
    }

    const abandonedAmountDueVnd = abandonedSessions.reduce(
      (sessionTotal, session) =>
        sessionTotal + session.orderItems.reduce((itemTotal, item) => itemTotal + item.unitPriceVnd * item.quantity, 0),
      0,
    )
    const abandonedRow = reconciliationByStatus.get('ABANDONED_UNPAID')

    if (abandonedRow) {
      abandonedRow.sessionCount = abandonedSessions.length
      abandonedRow.amountDueVnd = abandonedAmountDueVnd
      abandonedRow.amountReceivedVnd = 0
    }

    const paidSessionCount = payments.length
    const dailyRevenue = enumerateDateKeys(query.from, query.to).map(
      (date) =>
        dailyRevenueByDate.get(date) ?? {
          date,
          revenueVnd: 0,
          paidSessionCount: 0,
        },
    )
    const reconciliation: ReportReconciliationRowType[] = reportReconciliationStatusValues.map((status) => ({
      status,
      ...(reconciliationByStatus.get(status) ?? {
        sessionCount: 0,
        amountDueVnd: 0,
        amountReceivedVnd: 0,
      }),
    }))

    return {
      range: {
        from: query.from,
        to: query.to,
        timeZone: REPORT_TIME_ZONE,
      },
      summary: {
        revenueVnd,
        paidSessionCount,
        closedSessionCount,
        averageRevenuePerPaidSessionVnd: paidSessionCount > 0 ? Math.round(revenueVnd / paidSessionCount) : 0,
        openSessionCount,
        pendingItemCount,
      },
      dailyRevenue,
      reconciliation,
      topDishes,
    }
  }
}
