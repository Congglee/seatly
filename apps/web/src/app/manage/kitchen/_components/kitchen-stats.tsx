import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface KitchenStatsProps {
  pendingCount: number
  inProgressCount: number
  readyCount: number
  attentionCount: number
  isLoading?: boolean
}

export default function KitchenStats({
  pendingCount,
  inProgressCount,
  readyCount,
  attentionCount,
  isLoading = false,
}: KitchenStatsProps) {
  const stats = [
    { label: 'Chờ nhận', value: pendingCount, tone: 'text-amber-700 dark:text-amber-300' },
    { label: 'Đang làm', value: inProgressCount, tone: 'text-sky-700 dark:text-sky-300' },
    { label: 'Chờ giao ra bàn', value: readyCount, tone: 'text-emerald-700 dark:text-emerald-300' },
    { label: 'Sắp trễ / trễ', value: attentionCount, tone: 'text-red-700 dark:text-red-300' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardHeader className="gap-1 space-y-0 p-4">
            <CardDescription className="text-xs font-medium">{stat.label}</CardDescription>
            {isLoading ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <CardTitle className={cn('text-2xl tabular-nums', stat.tone)}>{stat.value}</CardTitle>
            )}
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}
