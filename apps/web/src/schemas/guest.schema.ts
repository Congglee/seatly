export type MockGuestLoginBodyType = {
  name: string
  tableNumber: number
  token: string
}

export type MockGuestCreateOrdersBodyType = {
  dishId: string
  quantity: number
}[]
