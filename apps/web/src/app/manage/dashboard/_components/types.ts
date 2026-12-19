export interface ChartConfig {
  dataKey: string
  label: string
  color: string
}

export interface RevenueChartPoint {
  date: string
  revenue: number
  paidSessionCount: number
}

export interface DishRankingDataPoint {
  id: string
  name: string
  quantity: number
}
