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
import { AlertCircle, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'

export default function DashboardView() {
  const [fromDate, setFromDate] = useState(() => getDefaultHcmDateRange().fromDate)
  const [toDate, setToDate] = useState(() => getDefaultHcmDateRange().toDate)

  const query = useMemo<ReportOverviewQueryType>(
    () => ({
      from: toDateKey(fromDate),
      to: toDateKey(toDate),
    }),
    [fromDate, toDate],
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
    const nextRange = getDefaultHcmDateRange()
    setFromDate(nextRange.fromDate)
    setToDate(nextRange.toDate)
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    setFromDate(from)
    setToDate(to)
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
              <AlertCircle />
              <AlertTitle>{report ? 'Không thể làm mới báo cáo' : 'Không thể tải báo cáo'}</AlertTitle>
              <AlertDescription>{getApiErrorMessage(reportQuery.error)}</AlertDescription>
              <AlertAction>
                <Button type="button" variant="outline" size="sm" className="h-11 px-3" onClick={handleRefresh}>
                  <RefreshCw data-icon="inline-start" />
                  Thử lại
                </Button>
              </AlertAction>
            </Alert>
          ) : null}
          {report ? (
            <>
              <DashboardStatsCards summary={report.summary} abandonedSessionCount={abandonedSessionCount} />
              {report.summary.closedSessionCount === 0 ? (
                <DashboardEmptyState />
              ) : (
                <>
                  <ReconciliationBreakdown rows={report.reconciliation} />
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
