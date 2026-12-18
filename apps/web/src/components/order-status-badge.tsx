import { Badge } from '@/components/ui/badge'
import { ORDER_ITEM_STATUS_CONFIG } from '@/constants/order-item-status'
import { cn } from '@/lib/utils'
import type { OrderItemStatus } from '@seatly/shared'

interface OrderStatusBadgeProps {
  status: OrderItemStatus
  className?: string
}

export default function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  const config = ORDER_ITEM_STATUS_CONFIG[status]
  const StatusIcon = config.icon

  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 whitespace-nowrap px-2 py-0.5 font-medium', config.badgeClassName, className)}
    >
      <StatusIcon className="size-3.5" />
      {config.label}
    </Badge>
  )
}
