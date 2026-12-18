import type { MockDishStatusValues } from '@/constants/type'

export type MockDishStatusType = (typeof MockDishStatusValues)[number]

export type MockDishType = {
  id: string
  name: string
  price: number
  description: string
  image: string
  status: MockDishStatusType
  createdAt: string
  updatedAt: string
}

export type MockDishListResType = {
  data: {
    items: MockDishType[]
    totalItem: number
    totalPage: number
    page: number
    limit: number
  }
  message: string
}

export type MockDishResType = {
  data: MockDishType
  message: string
}

export type MockCreateDishBodyType = {
  name: string
  price: number
  description: string
  image: string
  status?: MockDishStatusType
}

export type MockUpdateDishBodyType = MockCreateDishBodyType
