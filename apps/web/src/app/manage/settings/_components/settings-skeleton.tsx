import { Skeleton } from '@/components/ui/skeleton'

export default function SettingsSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex gap-1 overflow-hidden rounded-lg bg-muted p-1 md:grid md:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-11 w-24 shrink-0 rounded-md bg-background/70 md:w-full" />
        ))}
      </div>
      <div className="rounded-lg border bg-card shadow-sm">
        <div className="flex items-start gap-3 border-b px-5 py-4 sm:px-6">
          <Skeleton className="size-9 shrink-0 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,260px)_1fr] lg:gap-8">
            <div className="space-y-3">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="aspect-square w-full max-w-64 rounded-xl" />
            </div>
            <div className="space-y-5">
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-3 w-56 max-w-full" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="size-4" />
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2 border-t bg-muted/20 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <Skeleton className="h-10 w-full sm:w-24" />
          <Skeleton className="h-10 w-full sm:w-32" />
        </div>
      </div>
    </div>
  )
}
