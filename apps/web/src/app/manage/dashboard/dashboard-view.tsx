'use client'

import DashboardEmptyState from '@/app/manage/dashboard/_components/dashboard-empty-state'
import DashboardFilters from '@/app/manage/dashboard/_components/dashboard-filters'
import DashboardSkeleton from '@/app/manage/dashboard/_components/dashboard-skeleton'
import DashboardStatsCards from '@/app/manage/dashboard/_components/dashboard-stats-cards'
import DishRankingCharts from '@/app/manage/dashboard/_components/dish-ranking-charts'
import ReconciliationBreakdown from '@/app/manage/dashboard/_components/reconciliation-breakdown'
import RevenueCharts from '@/app/manage/dashboard/_components/revenue-charts'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getDefaultHcmDateRange, toDateKey } from '@/lib/utils/date'
import { useReportOverviewQuery } from '@/queries/use-reports'
import type { ReportOverviewQueryType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

const isDateKey = (value: string | null): value is string => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
}

const parseDateKey = (value: string, endOfDay: boolean) => {
  const [year, month, day] = value.split('-').map(Number)
  return endOfDay ? new Date(year, month - 1, day, 23, 59, 59, 999) : new Date(year, month - 1, day)
}

export default function DashboardView() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const defaultRange = getDefaultHcmDateRange()
  const defaultFromKey = toDateKey(defaultRange.fromDate)
  const defaultToKey = toDateKey(defaultRange.toDate)
  const fromParam = searchParams.get('from')
  const toParam = searchParams.get('to')
  const validRange =
    isDateKey(fromParam) && isDateKey(toParam) && fromParam <= toParam ? { from: fromParam, to: toParam } : null
  const fromKey = validRange?.from ?? defaultFromKey
  const toKey = validRange?.to ?? defaultToKey
  const fromDate = useMemo(() => parseDateKey(fromKey, false), [fromKey])
  const toDate = useMemo(() => parseDateKey(toKey, true), [toKey])

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  const query = useMemo<ReportOverviewQueryType>(
    () => ({
      from: fromKey,
      to: toKey,
    }),
    [fromKey, toKey],
  )
  const reportQuery = useReportOverviewQuery(query)
  const report = reportQuery.data
  const abandonedSessionCount =
    report?.reconciliation.find((row) => row.status === 'ABANDONED_UNPAID')?.sessionCount ?? 0
  const revenueChartData = useMemo(
    () =>
      report?.dailyRevenue.map((day) => ({
        date: day.date,
        revenue: day.revenueVnd,
        paidSessionCount: day.paidSessionCount,
      })) ?? [],
    [report?.dailyRevenue],
  )
  const dishRankingData = useMemo(
    () =>
      report?.topDishes.map((dish) => ({
        id: dish.menuItemId,
        name: dish.name,
        quantity: dish.quantity,
      })) ?? [],
    [report?.topDishes],
  )

  const handleResetDateFilter = () => {
    updateQuery({ from: null, to: null })
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    updateQuery({ from: toDateKey(from), to: toDateKey(to) })
  }

  const handleRefresh = () => {
    void reportQuery.refetch()
  }

  return (
    <div className="mt-5 space-y-5">
      <DashboardFilters
        fromDate={fromDate}
        toDate={toDate}
        isRefreshing={reportQuery.isFetching}
        onDateRangeChange={handleDateRangeChange}
        onReset={handleResetDateFilter}
        onRefresh={handleRefresh}
      />
      {reportQuery.isLoading ? (
        <DashboardSkeleton />
      ) : (
        <>
          {reportQuery.isError ? (
            <Alert variant="destructive">
              <WarningCircleIcon />
              <AlertTitle>{report ? 'Không thể làm mới báo cáo' : 'Không thể tải báo cáo'}</AlertTitle>
              <AlertDescription>{getApiErrorMessage(reportQuery.error)}</AlertDescription>
              <AlertAction>
                <Button type="button" variant="outline" size="sm" className="h-11 px-3" onClick={handleRefresh}>
                  <ArrowsClockwiseIcon data-icon="inline-start" />
                  Thử lại
                </Button>
              </AlertAction>
            </Alert>
          ) : null}
          {report ? (
            <>
              <DashboardStatsCards summary={report.summary} abandonedSessionCount={abandonedSessionCount} />
              {report.summary.closedSessionCount === 0 ? (
                <DashboardEmptyState
                  isDefaultRange={fromKey === defaultFromKey && toKey === defaultToKey}
                  onReset={handleResetDateFilter}
                />
              ) : (
                <>
                  <ReconciliationBreakdown rows={report.reconciliation} from={fromKey} to={toKey} />
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
                    <div className="col-span-1 lg:col-span-3 xl:col-span-4">
                      <RevenueCharts data={revenueChartData} />
                    </div>
                    <div className="col-span-1 lg:col-span-3 xl:col-span-2">
                      <DishRankingCharts data={dishRankingData} />
                    </div>
                  </div>
                </>
              )}
            </>
          ) : null}
        </>
      )}
    </div>
  )
}
