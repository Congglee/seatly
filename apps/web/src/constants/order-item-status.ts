import type { OrderItemStatus, OrderActorType } from '@seatly/shared'
import { BowlSteamIcon } from '@phosphor-icons/react/dist/csr/BowlSteam'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ChecksIcon } from '@phosphor-icons/react/dist/csr/Checks'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { FlameIcon } from '@phosphor-icons/react/dist/csr/Flame'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { ProhibitIcon } from '@phosphor-icons/react/dist/csr/Prohibit'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'

export type StaffOrderStatusFilter = 'ALL' | 'PENDING' | 'IN_PROGRESS' | 'READY' | 'SERVED' | 'CLOSED'

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'progress'

export const ORDER_ITEM_STATUS_CONFIG: Record<
  OrderItemStatus,
  {
    label: string
    description: string
    icon: PhosphorIcon
    badgeVariant: BadgeTone
    badgeClassName: string
    dotClassName: string
  }
> = {
  PENDING: {
    label: 'Chờ bếp nhận',
    description: 'Đã gửi tới bếp và đang chờ xác nhận.',
    icon: ClockIcon,
    badgeVariant: 'warning',
    badgeClassName: 'border-status-warning-border bg-status-warning-surface text-status-warning',
    dotClassName: 'bg-status-warning',
  },
  ACCEPTED: {
    label: 'Bếp đã nhận',
    description: 'Bếp đã xác nhận và sẵn sàng bắt đầu.',
    icon: CheckCircleIcon,
    badgeVariant: 'info',
    badgeClassName: 'border-status-info-border bg-status-info-surface text-status-info',
    dotClassName: 'bg-status-info',
  },
  PREPARING: {
    label: 'Đang chế biến',
    description: 'Bếp đang chuẩn bị món này.',
    icon: FlameIcon,
    badgeVariant: 'progress',
    badgeClassName:
      'border-orange-500/25 bg-orange-500/12 text-orange-700 dark:border-orange-400/20 dark:text-orange-300',
    dotClassName: 'bg-orange-500',
  },
  READY: {
    label: 'Bếp đã xong',
    description: 'Món bếp đã xong, chờ nhân viên giao ra bàn.',
    icon: ChecksIcon,
    badgeVariant: 'success',
    badgeClassName: 'border-status-success-border bg-status-success-surface text-status-success',
    dotClassName: 'bg-status-success',
  },
  SERVED: {
    label: 'Đã giao',
    description: 'Món đã được mang ra bàn.',
    icon: BowlSteamIcon,
    badgeVariant: 'neutral',
    badgeClassName: 'border-border bg-muted/70 text-muted-foreground',
    dotClassName: 'bg-muted-foreground/60',
  },
  REJECTED: {
    label: 'Bị từ chối',
    description: 'Bếp không thể chuẩn bị món này.',
    icon: XCircleIcon,
    badgeVariant: 'danger',
    badgeClassName: 'border-status-danger-border bg-status-danger-surface text-status-danger',
    dotClassName: 'bg-status-danger',
  },
  CANCELLED: {
    label: 'Đã huỷ',
    description: 'Món đã được huỷ khỏi phiên.',
    icon: ProhibitIcon,
    badgeVariant: 'neutral',
    badgeClassName: 'border-border bg-muted/60 text-muted-foreground',
    dotClassName: 'bg-muted-foreground/40',
  },
}

export const ORDER_ACTOR_LABELS: Record<OrderActorType, string> = {
  GUEST: 'Khách',
  OWNER: 'Chủ quán',
  EMPLOYEE: 'Nhân viên',
  KITCHEN: 'Bếp',
}

export const KITCHEN_PRIMARY_ACTIONS: Partial<
  Record<
    OrderItemStatus,
    {
      label: string
      bulkLabel: string
      nextStatus: 'ACCEPTED' | 'PREPARING' | 'READY'
      successMessage: string
      icon: PhosphorIcon
    }
  >
> = {
  PENDING: {
    label: 'Nhận món',
    bulkLabel: 'Nhận tất cả',
    nextStatus: 'ACCEPTED',
    successMessage: 'Đã nhận món',
    icon: CheckCircleIcon,
  },
  ACCEPTED: {
    label: 'Bắt đầu làm',
    bulkLabel: 'Bắt đầu tất cả',
    nextStatus: 'PREPARING',
    successMessage: 'Đã bắt đầu chế biến',
    icon: FlameIcon,
  },
  PREPARING: {
    label: 'Báo xong',
    bulkLabel: 'Báo xong tất cả',
    nextStatus: 'READY',
    successMessage: 'Đã báo xong món',
    icon: ChecksIcon,
  },
}

export const STAFF_ORDER_FILTER_OPTIONS: Array<{ value: StaffOrderStatusFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'READY', label: 'Bếp đã xong' },
  { value: 'PENDING', label: 'Chờ bếp' },
  { value: 'IN_PROGRESS', label: 'Đang làm' },
  { value: 'SERVED', label: 'Đã giao' },
  { value: 'CLOSED', label: 'Đã huỷ / từ chối' },
]

export const KitchenDishIcon = ForkKnifeIcon
