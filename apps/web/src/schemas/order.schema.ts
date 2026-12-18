import type { MockDishStatusType } from '@/schemas/dish.schema'
import type { MockAccountType, MockGuestType } from '@/schemas/account.schema'
import type { MockOrderStatusValue } from '@/constants/type'

export type MockDishSnapshotType = {
  id: string
  name: string
  price: number
  image: string
  description: string
  status: MockDishStatusType
  dishId: string | null
  createdAt: string
  updatedAt: string
}

export type MockOrderType = {
  id: string
  guestId: string | null
  guest: MockGuestType | null
  tableNumber: number | null
  dishSnapshotId: string
  dishSnapshot: MockDishSnapshotType
  quantity: number
  orderHandlerId: string | null
  paymentId?: string | null
  orderHandler: MockAccountType | null
  status: MockOrderStatusValue
  createdAt: string
  updatedAt: string
}

export type MockGetOrdersResType = {
  data: {
    items: MockOrderType[]
    totalItem: number
    totalPage: number
    page: number
    limit: number
  }
  message: string
}

export type MockGetOrderDetailResType = {
  message: string
  data: MockOrderType & { table: import('@/schemas/table.schema').MockTableType }
}

export type MockCreateOrderBodyType = {
  name: string
  tableNumber: number
}

export type MockUpdateOrderBodyType = {
  status: MockOrderStatusValue
  dishId: string
  quantity: number
}
