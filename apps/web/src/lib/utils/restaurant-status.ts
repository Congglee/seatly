import { MockDishStatus, MockOrderStatus, MockTableStatus } from '@/constants/type'
import { BookX, CookingPot, HandCoins, Loader, Truck } from 'lucide-react'

export const getDishStatus = (status: (typeof MockDishStatus)[keyof typeof MockDishStatus]) => {
  switch (status) {
    case MockDishStatus.Available:
      return 'Có sẵn'
    case MockDishStatus.Unavailable:
      return 'Tạm hết'
    default:
      return 'Đã ẩn'
  }
}

export const getOrderStatus = (status: (typeof MockOrderStatus)[keyof typeof MockOrderStatus]) => {
  switch (status) {
    case MockOrderStatus.Delivered:
      return 'Đã giao'
    case MockOrderStatus.Paid:
      return 'Đã thanh toán'
    case MockOrderStatus.Pending:
      return 'Chờ xử lý'
    case MockOrderStatus.Processing:
      return 'Đang chế biến'
    default:
      return 'Đã từ chối'
  }
}

export const getTableStatus = (status: (typeof MockTableStatus)[keyof typeof MockTableStatus]) => {
  switch (status) {
    case MockTableStatus.Available:
      return 'Còn trống'
    case MockTableStatus.Reserved:
      return 'Đã đặt trước'
    default:
      return 'Đã ẩn'
  }
}

export const OrderStatusIcon = {
  [MockOrderStatus.Pending]: Loader,
  [MockOrderStatus.Processing]: CookingPot,
  [MockOrderStatus.Rejected]: BookX,
  [MockOrderStatus.Delivered]: Truck,
  [MockOrderStatus.Paid]: HandCoins,
}
