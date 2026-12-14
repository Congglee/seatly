import { Skeleton } from '@/components/ui/skeleton'

export default function GuestEntryFallback() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <Skeleton className="size-20 rounded-2xl" />
      <div className="space-y-2 text-center">
        <Skeleton className="mx-auto h-6 w-48" />
        <Skeleton className="mx-auto h-4 w-64" />
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  )
}
