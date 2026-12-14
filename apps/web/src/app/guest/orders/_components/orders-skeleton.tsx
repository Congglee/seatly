import OrderItemCardSkeleton from '@/app/guest/orders/_components/order-item-card-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

export default function OrdersSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <Skeleton className="h-3 w-24" />
        <OrderItemCardSkeleton />
        <OrderItemCardSkeleton />
      </div>
    </div>
  )
}
