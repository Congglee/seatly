import { Badge } from '@/components/ui/badge'
import { ORDER_STATUS_BADGE_CONFIG } from '@/constants/order-status'
import type { MockOrderStatusValue } from '@/constants/type'
import { cn } from '@/lib/utils'

interface OrderStatusBadgeProps {
  status: MockOrderStatusValue
  className?: string
}

export default function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  const config = ORDER_STATUS_BADGE_CONFIG[status]

  if (!config) return null

  const StatusIcon = config.icon

  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 whitespace-nowrap px-2 py-0.5 font-medium', config.className, className)}
    >
      <StatusIcon className="size-3.5" />
      {config.label}
    </Badge>
  )
}
