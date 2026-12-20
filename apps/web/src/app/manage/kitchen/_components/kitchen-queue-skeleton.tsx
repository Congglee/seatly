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
        {Array.from({ length: 3 }).map((_, index) => (
          <article key={index} className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-6 w-16 rounded-full" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-5 w-8 rounded-md" />
                </div>
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3.5 w-56 max-w-full" />
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
                <Skeleton className="h-11 w-36 rounded-md" />
                <Skeleton className="h-10 w-full rounded-md sm:w-36" />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
