import { Skeleton } from '@/components/ui/skeleton'

export default function OrderItemCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-xl border border-border bg-card p-3">
      <Skeleton className="size-20 shrink-0 rounded-lg sm:size-24" />
      <div className="flex flex-1 flex-col justify-between gap-2 py-1">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-5 w-24 rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </div>
  )
}
