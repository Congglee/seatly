import { Skeleton } from '@/components/ui/skeleton'

export default function GuestEntryLoading() {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-border bg-card p-6">
      <Skeleton className="mx-auto size-20 rounded-2xl" />
      <Skeleton className="mx-auto h-5 w-40" />
      <Skeleton className="mx-auto h-4 w-56" />
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  )
}
