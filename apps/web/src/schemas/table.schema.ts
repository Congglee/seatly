import type { MockTableStatusValues } from '@/constants/type'

export type MockTableStatusType = (typeof MockTableStatusValues)[number]

export type MockTableType = {
  number: number
  capacity: number
  status: MockTableStatusType
  token: string
  createdAt: string
  updatedAt: string
  isOccupied: boolean
  occupiedAt?: string
  lastActivityAt?: string
}

export type MockTableListResType = {
  data: {
    items: MockTableType[]
    totalItem: number
    totalPage: number
    page: number
    limit: number
  }
  message: string
}

export type MockTableResType = {
  data: MockTableType
  message: string
}

export type MockCreateTableBodyType = {
  number: number
  capacity: number
  status?: MockTableStatusType
}

export type MockUpdateTableBodyType = {
  changeToken: boolean
  capacity: number
  status?: MockTableStatusType
}
