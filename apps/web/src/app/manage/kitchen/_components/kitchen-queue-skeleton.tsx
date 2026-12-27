import { Skeleton } from '@/components/ui/skeleton'

export default function KitchenQueueSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Đang tải hàng đợi bếp...</span>
      <div className="space-y-1.5" aria-hidden="true">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      <div className="flex flex-col gap-3" aria-hidden="true">
        {Array.from({ length: 2 }).map((_, index) => (
          <article key={index} className="overflow-hidden rounded-lg border border-border/70 bg-card">
            <div className="flex items-start justify-between gap-2 border-b border-border/60 bg-muted/20 px-4 py-3">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3.5 w-44" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="flex gap-2 border-b border-border/60 px-4 py-2.5">
              <Skeleton className="h-11 w-32" />
              <Skeleton className="h-11 w-28" />
            </div>
            <div className="divide-y divide-border/50">
              {Array.from({ length: 2 }).map((_, rowIndex) => (
                <div key={rowIndex} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="flex flex-1 items-start gap-3">
                    <Skeleton className="size-8 rounded-md" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-5 w-40 max-w-full" />
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3.5 w-56 max-w-full" />
                    </div>
                  </div>
                  <Skeleton className="h-11 w-28" />
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
