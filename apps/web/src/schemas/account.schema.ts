import type { MockRole } from '@/constants/type'
import type { MockDishType } from '@/schemas/dish.schema'
import type { MockTableType } from '@/schemas/table.schema'

export type MockAccountType = {
  id: string
  name: string
  email: string
  role: (typeof MockRole)['Owner'] | (typeof MockRole)['Employee']
  avatar: string | null
  ownerId: string | null
  createdAt: string
  updatedAt: string
}

export type MockGuestType = {
  id: string
  name: string
  tableNumber: number | null
  createdAt: string
  updatedAt: string
}

export type MockAccountListResType = {
  data: {
    items: MockAccountType[]
    totalItem: number
    totalPage: number
    page: number
    limit: number
  }
  message: string
}

export type MockGetListGuestsResType = {
  data: MockGuestType[]
  message: string
}

export type MockOrderGuestItemType = MockGuestType
export type MockOrderTableItemType = MockTableType
export type MockOrderDishItemType = MockDishType

export type MockCreateEmployeeAccountBodyType = {
  name: string
  email: string
  avatar?: string
  password: string
  confirmPassword: string
}

export type MockUpdateEmployeeAccountBodyType = {
  name: string
  email: string
  avatar?: string
  changePassword?: boolean
  password?: string
  confirmPassword?: string
  role?: (typeof MockRole)['Owner'] | (typeof MockRole)['Employee']
}

export type MockUpdateMeBodyType = {
  name: string
  avatar?: string
}

export type MockChangePasswordBodyType = {
  oldPassword: string
  password: string
  confirmPassword: string
}
