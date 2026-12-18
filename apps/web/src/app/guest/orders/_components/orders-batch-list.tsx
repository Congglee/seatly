import OrderItemCard from '@/app/guest/orders/_components/order-item-card'
import OrdersEmptyState from '@/app/guest/orders/_components/orders-empty-state'
import { cn } from '@/lib/utils'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import type { OrderBatchType, OrderItemType } from '@seatly/shared'
import { ClipboardList } from 'lucide-react'

interface OrdersBatchListProps {
  batches: OrderBatchType[]
  hasSummary: boolean
  cancellingItemId: string | null
  onCancel: (item: OrderItemType) => void
}

export default function OrdersBatchList({ batches, hasSummary, cancellingItemId, onCancel }: OrdersBatchListProps) {
  return (
    <div className={cn('mx-auto w-full max-w-lg flex-1 px-4 py-4', hasSummary ? 'pb-36' : 'pb-8')}>
      {batches.length === 0 ? (
        <OrdersEmptyState />
      ) : (
        <div className="space-y-6">
          {batches.map((batch, index) => (
            <section key={batch.id} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                  <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Đợt {batches.length - index}
                  </h2>
                </div>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {formatDateTimeToShortLocaleString(batch.createdAt)}
                </span>
              </div>
              <div className="space-y-2.5">
                {batch.orderItems.map((item) => (
                  <OrderItemCard
                    key={item.id}
                    item={item}
                    onCancel={onCancel}
                    isCancelling={cancellingItemId === item.id}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
