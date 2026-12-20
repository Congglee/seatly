import { Skeleton } from '@/components/ui/skeleton'

export default function GuestEntrySkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Đang kiểm tra mã QR của bàn...</span>
      <div className="flex flex-col items-center gap-4" aria-hidden="true">
        <Skeleton className="size-20 rounded-2xl" />
        <div className="space-y-2 text-center">
          <Skeleton className="mx-auto h-6 w-48" />
          <Skeleton className="mx-auto h-4 w-64 max-w-full" />
          <Skeleton className="mx-auto h-4 w-56 max-w-full" />
        </div>
      </div>
      <div className="flex w-full flex-col gap-4" aria-hidden="true">
        <div className="space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
      <Skeleton className="h-3 w-48" aria-hidden="true" />
    </div>
  )
}
