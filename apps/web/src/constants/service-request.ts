import type { ServiceRequestStatus, ServiceRequestType } from '@seatly/shared'

export const SERVICE_REQUEST_TYPE_LABELS: Record<ServiceRequestType, string> = {
  CALL_STAFF: 'Gọi nhân viên',
  REQUEST_BILL: 'Yêu cầu thanh toán',
}

export const SERVICE_REQUEST_STATUS_CONFIG: Record<
  ServiceRequestStatus,
  {
    label: string
    badgeClassName: string
  }
> = {
  PENDING: {
    label: 'Đang chờ',
    badgeClassName: 'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  ACKNOWLEDGED: {
    label: 'Đã nhận',
    badgeClassName: 'border-sky-500/25 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  DONE: {
    label: 'Đã xử lý',
    badgeClassName: 'border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  CANCELLED: {
    label: 'Đã huỷ',
    badgeClassName: 'border-border bg-muted/60 text-muted-foreground',
  },
}
