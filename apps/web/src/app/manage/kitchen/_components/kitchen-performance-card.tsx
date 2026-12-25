import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateKeyLabel } from '@/lib/utils/date'
import { formatKitchenMetric } from '@/lib/utils/kitchen-dispatch'
import type { KitchenStatsType } from '@seatly/shared'

interface KitchenPerformanceCardProps {
  stats: KitchenStatsType | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

export default function KitchenPerformanceCard({ stats, isLoading, isError, onRetry }: KitchenPerformanceCardProps) {
  return (
    <Card>
      <CardHeader className="gap-1 space-y-0 p-4 pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">Hiệu suất bếp hôm nay</CardTitle>
            <CardDescription className="text-xs">
              Thời gian từ lúc bắt đầu làm đến khi báo xong; đúng hạn khi món xong trước hạn hoàn thành.
            </CardDescription>
          </div>
          {stats ? (
            <Badge variant="outline" className="font-normal tabular-nums">
              {formatDateKeyLabel(stats.date)}
            </Badge>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-2">
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-8 w-24" />
                <Skeleton className="h-3 w-44" />
              </div>
            ))}
          </div>
        ) : isError || !stats ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <span>Không tải được thống kê bếp.</span>
            <Button type="button" variant="outline" size="sm" className="h-11 px-3" onClick={onRetry}>
              Thử lại
            </Button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Thời gian chế biến trung bình</p>
                <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                  {stats.averagePrepMinutes === null ? '—' : `${formatKitchenMetric(stats.averagePrepMinutes)} phút`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.completedCount > 0 ? `Tính trên ${stats.completedCount} lượt món đã báo xong` : null}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Tỷ lệ hoàn thành đúng hạn</p>
                <p className="mt-1 text-2xl font-semibold text-foreground tabular-nums">
                  {stats.onTimeRatePct === null ? '—' : `${formatKitchenMetric(stats.onTimeRatePct)}%`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.completedCount > 0
                    ? `${stats.onTimeCount}/${stats.completedCount} lượt món xong trước hạn`
                    : null}
                </p>
              </div>
            </div>
            {stats.completedCount === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">Chưa có lượt món nào báo xong hôm nay.</p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}
