export type MockDashboardDishIndicatorType = {
  id: string
  name: string
  price: number
  description: string
  image: string
  status: string
  successOrders: number
}

export type MockDashboardRevenueByDateType = {
  date: string
  revenue: number
}

export type MockDashboardIndicatorResType = {
  data: {
    revenue: number
    guestCount: number
    orderCount: number
    servingTableCount: number
    dishIndicator: MockDashboardDishIndicatorType[]
    revenueByDate: MockDashboardRevenueByDateType[]
  }
  message: string
}
