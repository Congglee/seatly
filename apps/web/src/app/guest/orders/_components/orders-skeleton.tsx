import OrderItemCardSkeleton from '@/app/guest/orders/_components/order-item-card-skeleton'
import { Skeleton } from '@/components/ui/skeleton'

export default function OrdersSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="rounded-xl border border-border bg-card p-3.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-2 h-3 w-56 max-w-full" />
        <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
        <OrderItemCardSkeleton />
        <OrderItemCardSkeleton />
      </div>
    </div>
  )
}
