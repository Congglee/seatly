import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const kitchenFilters = ['ALL', 'PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'ATTENTION'] as const
export type KitchenFilter = (typeof kitchenFilters)[number]

interface KitchenStatsProps {
  filter: KitchenFilter
  onFilter: (filter: KitchenFilter) => void
  pendingCount: number
  acceptedCount: number
  inProgressCount: number
  readyCount: number
  attentionCount: number
  isLoading?: boolean
}

export default function KitchenStats({
  filter,
  onFilter,
  pendingCount,
  acceptedCount,
  inProgressCount,
  readyCount,
  attentionCount,
  isLoading = false,
}: KitchenStatsProps) {
  const stats = [
    {
      id: 'ALL',
      label: 'Tất cả',
      value: pendingCount + acceptedCount + inProgressCount + readyCount,
    },
    {
      id: 'PENDING',
      label: 'Chờ nhận',
      value: pendingCount,
    },
    {
      id: 'ACCEPTED',
      label: 'Đã nhận',
      value: acceptedCount,
    },
    {
      id: 'PREPARING',
      label: 'Đang làm',
      value: inProgressCount,
    },
    {
      id: 'READY',
      label: 'Chờ giao',
      value: readyCount,
    },
    {
      id: 'ATTENTION',
      label: 'Sắp trễ / trễ',
      value: attentionCount,
    },
  ] as const

  return (
    <div
      className="grid grid-cols-2 gap-1.5 min-[380px]:grid-cols-3 sm:flex sm:flex-wrap"
      role="group"
      aria-label="Lọc món trong bếp"
    >
      {stats.map((stat) => (
        <Button
          type="button"
          key={stat.id}
          variant="outline"
          aria-pressed={filter === stat.id}
          onClick={() => onFilter(stat.id)}
          className="min-h-11 h-auto justify-between gap-1 px-2 text-xs whitespace-normal aria-pressed:border-primary aria-pressed:bg-secondary sm:gap-2 sm:text-sm"
        >
          {stat.label}
          <span
            className={cn(
              'text-sm font-semibold tabular-nums',
              stat.id === 'ATTENTION' && attentionCount > 0 && 'text-status-danger',
            )}
          >
            {isLoading ? <Skeleton className="h-5 w-6" /> : stat.value}
          </span>
        </Button>
      ))}
    </div>
  )
}
