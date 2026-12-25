import type { ServiceRequestStatus, ServiceRequestType } from '@seatly/shared'
import type { BadgeTone } from '@/constants/order-item-status'

export const SERVICE_REQUEST_TYPE_LABELS: Record<ServiceRequestType, string> = {
  CALL_STAFF: 'Gọi nhân viên',
  REQUEST_BILL: 'Yêu cầu thanh toán',
}

export const SERVICE_REQUEST_STATUS_CONFIG: Record<
  ServiceRequestStatus,
  {
    label: string
    badgeVariant: BadgeTone
  }
> = {
  PENDING: {
    label: 'Đang chờ',
    badgeVariant: 'warning',
  },
  ACKNOWLEDGED: {
    label: 'Đã nhận',
    badgeVariant: 'info',
  },
  DONE: {
    label: 'Đã xử lý',
    badgeVariant: 'success',
  },
  CANCELLED: {
    label: 'Đã huỷ',
    badgeVariant: 'neutral',
  },
}
