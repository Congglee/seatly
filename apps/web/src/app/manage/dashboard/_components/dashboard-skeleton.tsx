import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export default function DashboardSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Đang tải báo cáo tổng quan"
    >
      <span className="sr-only">Đang tải báo cáo tổng quan...</span>
      <div className="grid gap-4 lg:grid-cols-5 xl:grid-cols-12">
        <Card className="shadow-sm lg:col-span-3 xl:col-span-8">
          <CardContent className="space-y-6 p-5 sm:p-6">
            <div className="space-y-3">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-10 w-60 max-w-full" />
              <Skeleton className="h-4 w-64 max-w-full" />
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-border/70 pt-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-20 max-w-full" />
                  <Skeleton className="h-7 w-12" />
                </div>
              ))}
            </div>
            <Skeleton className="h-3 w-full max-w-md" />
          </CardContent>
        </Card>
        <Card className="shadow-sm lg:col-span-2 xl:col-span-4">
          <CardContent className="space-y-6 p-5 sm:p-6">
            <div className="space-y-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-8 w-10" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card className="shadow-sm">
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-3 w-40 max-w-full" />
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-6">
        <Card className="col-span-1 shadow-sm lg:col-span-3 xl:col-span-4">
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
        <Card className="col-span-1 shadow-sm lg:col-span-3 xl:col-span-2">
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-44 max-w-full" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
