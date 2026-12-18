import Image from 'next/image'
import OrderStatusBadge from '@/app/guest/orders/_components/order-status-badge'
import { MockOrderStatus } from '@/constants/type'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatRelativeTime } from '@/lib/utils/date'
import type { MockGetOrdersResType } from '@/schemas/order.schema'

interface OrderItemCardProps {
  order: MockGetOrdersResType['data']['items'][number]
}

export default function OrderItemCard({ order }: OrderItemCardProps) {
  const isPaid = order.status === MockOrderStatus.Paid
  const isRejected = order.status === MockOrderStatus.Rejected
  const lineTotal = order.dishSnapshot.price * order.quantity

  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border border-border bg-card p-3 transition-colors duration-150',
        (isPaid || isRejected) && 'opacity-60',
      )}
    >
      <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-24">
        <Image
          src={order.dishSnapshot.image}
          alt={order.dishSnapshot.name}
          fill
          sizes="(max-width: 640px) 80px, 96px"
          className={cn('object-cover', isRejected && 'grayscale')}
        />
        {order.quantity > 1 && (
          <div className="absolute top-1 left-1 flex size-5 items-center justify-center rounded-md bg-foreground/80 text-[10px] font-bold text-background tabular-nums">
            {order.quantity}
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3
              className={cn(
                'line-clamp-1 text-sm leading-snug font-semibold text-foreground',
                isRejected && 'text-muted-foreground line-through',
              )}
            >
              {order.dishSnapshot.name}
            </h3>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span
              className={cn(
                'text-sm font-semibold tabular-nums',
                isPaid ? 'text-muted-foreground' : isRejected ? 'text-muted-foreground line-through' : 'text-primary',
              )}
            >
              {formatCurrency(lineTotal)}
            </span>
            {order.quantity > 1 && (
              <span className="text-[10px] text-muted-foreground tabular-nums">
                ({order.quantity} x {formatCurrency(order.dishSnapshot.price)})
              </span>
            )}
          </div>
          <span className="text-[10px] whitespace-nowrap text-muted-foreground/70 tabular-nums">
            {formatRelativeTime(order.createdAt)}
          </span>
        </div>
      </div>
    </div>
  )
}
