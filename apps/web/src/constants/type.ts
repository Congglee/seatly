export const MockTokenType = {
  ForgotPasswordToken: 'ForgotPasswordToken',
  AccessToken: 'AccessToken',
  RefreshToken: 'RefreshToken',
  TableToken: 'TableToken',
} as const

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

export const MockPaymentStatus = {
  Pending: 'Pending',
  Succeeded: 'Succeeded',
  Failed: 'Failed',
  Expired: 'Expired',
  Cancelled: 'Cancelled',
  NeedsReview: 'NeedsReview',
} as const

export const MockPaymentStatusValues = [
  MockPaymentStatus.Pending,
  MockPaymentStatus.Succeeded,
  MockPaymentStatus.Failed,
  MockPaymentStatus.Expired,
  MockPaymentStatus.Cancelled,
  MockPaymentStatus.NeedsReview,
] as const

export const MockPaymentMethod = {
  Cash: 'Cash',
  ManualBankTransfer: 'ManualBankTransfer',
  BankTransferQr: 'BankTransferQr',
} as const

export const MockPaymentMethodValues = [
  MockPaymentMethod.Cash,
  MockPaymentMethod.ManualBankTransfer,
  MockPaymentMethod.BankTransferQr,
] as const

export const MockPaymentProvider = {
  SePay: 'SePay',
} as const

export const MockPaymentProviderValues = [MockPaymentProvider.SePay] as const

export const MockPaymentTransactionStatus = {
  Matched: 'Matched',
  Unmatched: 'Unmatched',
  Duplicate: 'Duplicate',
  AlreadySettled: 'AlreadySettled',
  NeedsReview: 'NeedsReview',
  Ignored: 'Ignored',
} as const

export const MockPaymentTransactionStatusValues = [
  MockPaymentTransactionStatus.Matched,
  MockPaymentTransactionStatus.Unmatched,
  MockPaymentTransactionStatus.Duplicate,
  MockPaymentTransactionStatus.AlreadySettled,
  MockPaymentTransactionStatus.NeedsReview,
  MockPaymentTransactionStatus.Ignored,
] as const
