export const MockRole = {
  Owner: 'Owner',
  Employee: 'Employee',
  Guest: 'Guest',
} as const

export const MockRoleValues = [MockRole.Owner, MockRole.Employee, MockRole.Guest] as const

export const MockTableStatus = {
  Available: 'Available',
  Hidden: 'Hidden',
  Reserved: 'Reserved',
} as const

export const MockTableStatusValues = [
  MockTableStatus.Available,
  MockTableStatus.Hidden,
  MockTableStatus.Reserved,
] as const

export const MockDishStatus = {
  Available: 'Available',
  Unavailable: 'Unavailable',
  Hidden: 'Hidden',
} as const

export const MockDishStatusValues = [
  MockDishStatus.Available,
  MockDishStatus.Unavailable,
  MockDishStatus.Hidden,
] as const

export const MockOrderStatus = {
  Pending: 'Pending',
  Processing: 'Processing',
  Rejected: 'Rejected',
  Delivered: 'Delivered',
  Paid: 'Paid',
} as const

export const MockOrderStatusValues = [
  MockOrderStatus.Pending,
  MockOrderStatus.Processing,
  MockOrderStatus.Rejected,
  MockOrderStatus.Delivered,
  MockOrderStatus.Paid,
] as const

export type MockOrderStatusValue = (typeof MockOrderStatusValues)[number]
