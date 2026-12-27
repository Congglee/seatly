import OrderItemCard from '@/app/guest/orders/_components/order-item-card'
import OrdersEmptyState from '@/app/guest/orders/_components/orders-empty-state'
import { cn } from '@/lib/utils'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import type { TabOrderBatchType, TabOrderItemType } from '@seatly/shared'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'

interface OrdersBatchListProps {
  batches: TabOrderBatchType[]
  hasSummary: boolean
  cancellingItemId: string | null
  onCancel: (item: TabOrderItemType) => void
  reserveFooterSpace?: boolean
}

export default function OrdersBatchList({
  batches,
  hasSummary,
  cancellingItemId,
  onCancel,
  reserveFooterSpace = true,
}: OrdersBatchListProps) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-lg px-4 py-4',
        reserveFooterSpace && 'flex-1',
        reserveFooterSpace && hasSummary ? 'pb-36' : 'pb-4',
      )}
    >
      {batches.length === 0 ? (
        <OrdersEmptyState />
      ) : (
        <div className="space-y-6">
          {batches.map((batch, index) => (
            <section key={batch.id} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardTextIcon className="size-3.5 text-muted-foreground" weight="regular" />
                  <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Đợt {batches.length - index}
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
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
