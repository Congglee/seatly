'use client'

import DashboardFilters from '@/app/manage/dashboard/_components/dashboard-filters'
import DashboardStatsCards from '@/app/manage/dashboard/_components/dashboard-stats-cards'
import DishRankingCharts from '@/app/manage/dashboard/_components/dish-ranking-charts'
import RevenueCharts from '@/app/manage/dashboard/_components/revenue-charts'
import { mockDashboardData } from '@/constants/mock-data'
import { getDefaultDateRange } from '@/lib/utils/date'
import { useState } from 'react'

export default function DashboardView() {
  const [fromDate, setFromDate] = useState(() => getDefaultDateRange().fromDate)
  const [toDate, setToDate] = useState(() => getDefaultDateRange().toDate)

  const dashboardData = mockDashboardData.data

  const stats = {
    revenue: dashboardData.revenue,
    guests: dashboardData.guestCount,
    orders: dashboardData.orderCount,
    activeTables: dashboardData.servingTableCount,
  }

  const dishRankingData = dashboardData.dishIndicator.map((dish) => ({
    id: dish.id,
    name: dish.name,
    orders: dish.successOrders,
    image: dish.image,
    description: dish.description,
  }))

  const handleResetDateFilter = () => {
    const nextRange = getDefaultDateRange()
    setFromDate(nextRange.fromDate)
    setToDate(nextRange.toDate)
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    setFromDate(from)
    setToDate(to)
  }

  return (
    <div className="mt-8 space-y-8">
      <DashboardFilters
        fromDate={fromDate}
        toDate={toDate}
        onDateRangeChange={handleDateRangeChange}
        onReset={handleResetDateFilter}
      />
      <DashboardStatsCards stats={stats} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
        <div className="col-span-1 lg:col-span-3 xl:col-span-4">
          <RevenueCharts data={dashboardData.revenueByDate} />
        </div>
        <div className="col-span-1 lg:col-span-3 xl:col-span-2">
          <DishRankingCharts data={dishRankingData} />
        </div>
      </div>
    </div>
  )
}
