import type {
  PaymentConfirmationSource,
  PaymentMethod,
  ReconciliationLedgerItemKind,
  ReconciliationLedgerStatus,
  ReconciliationStatus,
} from '@seatly/shared'

export const paymentReviewReasonLabels: Record<string, string> = {
  ACCOUNT_MISMATCH: 'Sai tài khoản nhận tiền',
  ACCOUNT_CONFIG_MISMATCH: 'Cấu hình ngân hàng không khớp',
  QR_NOT_FOUND: 'Không tìm thấy mã QR',
  UNMATCHED_CODE: 'Nội dung chuyển khoản không có mã hợp lệ',
  CROSS_TENANT_CODE: 'Mã QR không thuộc quán này',
  CODE_MISMATCH: 'Mã thanh toán không khớp nội dung chuyển khoản',
  QR_INVALIDATED: 'Mã QR đã hết hiệu lực',
  BILL_CHANGED: 'Hóa đơn đã thay đổi',
  AMOUNT_MISMATCH: 'Số tiền chuyển không khớp QR hoặc hóa đơn',
  MULTIPLE_TRANSFERS: 'Có nhiều giao dịch cho cùng nhóm',
  PAYMENT_ALREADY_EXISTS: 'Nhóm đã có khoản thanh toán',
  SESSION_NOT_OPEN: 'Nhóm hoặc phiên đã đóng',
  SESSION_NOT_FOUND: 'Không tìm thấy nhóm hoặc phiên',
  PAYMENT_ACCOUNT_UNAVAILABLE: 'Tài khoản nhận tiền chưa sẵn sàng',
  PAYMENT_AMOUNT_LIMIT_EXCEEDED: 'Số tiền vượt giới hạn hệ thống',
  RESTAURANT_SUSPENDED: 'Quán đang tạm ngưng hoạt động',
  SEPAY_CONFIG_UNAVAILABLE: 'Cấu hình SePay chưa sẵn sàng',
}

export const reconciliationLedgerKindLabels: Record<ReconciliationLedgerItemKind, string> = {
  PAYMENT: 'Khoản thu',
  BANK_TRANSACTION: 'Giao dịch ngân hàng',
  QR: 'QR thanh toán',
}

export const reconciliationLedgerStatusLabels: Record<ReconciliationLedgerStatus, string> = {
  PENDING: 'Chờ thanh toán',
  INVALIDATED: 'Hết hiệu lực',
  WAITING_SERVICE: 'Chờ giao món',
  REVIEW: 'Cần kiểm tra',
  SUCCESS: 'Thành công',
  DISMISSED: 'Đã kết thúc kiểm tra',
}

export const paymentReconciliationLabels: Record<ReconciliationStatus, string> = {
  EXACT: 'Thu đủ',
  UNDERPAID: 'Thu thiếu',
  OVERPAID: 'Thu thừa',
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  VIETQR: 'Chuyển khoản',
}

export const paymentConfirmationSourceLabels: Record<PaymentConfirmationSource, string> = {
  MANUAL: 'Thủ công',
  SEPAY: 'SePay tự động',
}

export const reconciliationLedgerStatusBadgeVariant: Record<
  ReconciliationLedgerStatus,
  'info' | 'neutral' | 'warning' | 'danger' | 'success'
> = {
  PENDING: 'info',
  INVALIDATED: 'neutral',
  WAITING_SERVICE: 'warning',
  REVIEW: 'danger',
  SUCCESS: 'success',
  DISMISSED: 'neutral',
}

export const formatLedgerAmount = (value: string) => {
  const amount = Number(value)
  return Number.isSafeInteger(amount) ? amount : null
}
