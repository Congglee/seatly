import { Skeleton } from '@/components/ui/skeleton'

export default function MenuSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <Skeleton className="h-10 w-full rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex gap-3 rounded-xl border border-border bg-card p-3">
              <Skeleton className="size-24 shrink-0 rounded-lg sm:size-28" />
              <div className="flex flex-1 flex-col justify-between gap-2 py-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
