import { Skeleton } from '@/components/ui/skeleton'

export default function ManagePageSkeleton() {
  return (
    <div className="px-4 py-8 sm:px-8" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Đang tải nội dung trang quản lý...</span>
      <div className="flex items-center gap-2" aria-hidden="true">
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-3.5 w-3" />
        <Skeleton className="h-3.5 w-28" />
      </div>
      <div className="mt-4 space-y-2" aria-hidden="true">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="mt-8 space-y-4" aria-hidden="true">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-lg border bg-card p-4 shadow-sm">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="mt-3 h-7 w-24" />
            </div>
          ))}
        </div>
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-9 w-44" />
            <Skeleton className="h-9 w-32" />
          </div>
          <div className="mt-4 space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
