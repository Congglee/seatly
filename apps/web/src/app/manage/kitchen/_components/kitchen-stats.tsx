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
    { label: 'Chờ nhận', value: pendingCount },
    { label: 'Đang làm', value: inProgressCount },
    { label: 'Chờ giao', value: readyCount },
    { label: 'Sắp trễ / trễ', value: attentionCount, urgent: attentionCount > 0 },
  ]

  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-6" aria-label="Tình hình bếp">
      {stats.map((stat) => (
        <div key={stat.label} className="flex items-center justify-between gap-2">
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className={cn('text-lg font-semibold tabular-nums', stat.urgent && 'text-red-700 dark:text-red-300')}>
            {isLoading ? <Skeleton className="h-5 w-6" /> : stat.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
