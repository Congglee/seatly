import type { OrderItemStatus, OrderActorType } from '@seatly/shared'
import {
  Ban,
  CheckCheck,
  CheckCircle2,
  Clock3,
  Flame,
  Truck,
  UtensilsCrossed,
  XCircle,
  type LucideIcon,
} from 'lucide-react'

export type StaffOrderStatusFilter = 'ALL' | 'PENDING' | 'IN_PROGRESS' | 'READY' | 'SERVED' | 'CLOSED'

export const ORDER_ITEM_STATUS_CONFIG: Record<
  OrderItemStatus,
  {
    label: string
    description: string
    icon: LucideIcon
    badgeClassName: string
    dotClassName: string
  }
> = {
  PENDING: {
    label: 'Chờ bếp nhận',
    description: 'Đã gửi tới bếp và đang chờ xác nhận.',
    icon: Clock3,
    badgeClassName: 'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300 dark:border-amber-400/20',
    dotClassName: 'bg-amber-500',
  },
  ACCEPTED: {
    label: 'Bếp đã nhận',
    description: 'Bếp đã xác nhận và sẵn sàng bắt đầu.',
    icon: CheckCircle2,
    badgeClassName: 'border-sky-500/25 bg-sky-500/12 text-sky-700 dark:text-sky-300 dark:border-sky-400/20',
    dotClassName: 'bg-sky-500',
  },
  PREPARING: {
    label: 'Đang chế biến',
    description: 'Bếp đang chuẩn bị món này.',
    icon: Flame,
    badgeClassName:
      'border-orange-500/25 bg-orange-500/12 text-orange-700 dark:text-orange-300 dark:border-orange-400/20',
    dotClassName: 'bg-orange-500',
  },
  READY: {
    label: 'Sẵn sàng phục vụ',
    description: 'Món đã xong, nhân viên sẽ mang ra bàn.',
    icon: CheckCheck,
    badgeClassName:
      'border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 dark:border-emerald-400/20',
    dotClassName: 'bg-emerald-500',
  },
  SERVED: {
    label: 'Đã phục vụ',
    description: 'Món đã được mang ra bàn.',
    icon: Truck,
    badgeClassName: 'border-border bg-muted/70 text-muted-foreground',
    dotClassName: 'bg-muted-foreground/60',
  },
  REJECTED: {
    label: 'Bị từ chối',
    description: 'Bếp không thể chuẩn bị món này.',
    icon: XCircle,
    badgeClassName: 'border-red-500/25 bg-red-500/12 text-red-700 dark:text-red-300 dark:border-red-400/20',
    dotClassName: 'bg-red-500',
  },
  CANCELLED: {
    label: 'Đã huỷ',
    description: 'Món đã được huỷ khỏi phiên.',
    icon: Ban,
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
      nextStatus: 'ACCEPTED' | 'PREPARING' | 'READY'
      successMessage: string
      icon: LucideIcon
    }
  >
> = {
  PENDING: {
    label: 'Nhận món',
    nextStatus: 'ACCEPTED',
    successMessage: 'Đã nhận món',
    icon: CheckCircle2,
  },
  ACCEPTED: {
    label: 'Bắt đầu làm',
    nextStatus: 'PREPARING',
    successMessage: 'Đã bắt đầu chế biến',
    icon: Flame,
  },
  PREPARING: {
    label: 'Báo xong',
    nextStatus: 'READY',
    successMessage: 'Đã báo xong món',
    icon: CheckCheck,
  },
}

export const STAFF_ORDER_FILTER_OPTIONS: Array<{ value: StaffOrderStatusFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'READY', label: 'Sẵn sàng giao' },
  { value: 'PENDING', label: 'Chờ bếp' },
  { value: 'IN_PROGRESS', label: 'Đang làm' },
  { value: 'SERVED', label: 'Đã giao' },
  { value: 'CLOSED', label: 'Đã huỷ / từ chối' },
]

export const KitchenDishIcon = UtensilsCrossed
