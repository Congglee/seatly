import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { cn } from '@/lib/utils'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { type DateRange } from 'react-day-picker'

interface DashboardFiltersProps {
  fromDate: Date
  toDate: Date
  isRefreshing: boolean
  onDateRangeChange: (range: { from: Date; to: Date }) => void
  onReset: () => void
  onRefresh: () => void
}

export default function DashboardFilters({
  fromDate,
  toDate,
  isRefreshing,
  onDateRangeChange,
  onReset,
  onRefresh,
}: DashboardFiltersProps) {
  const selectedDateRange: DateRange = {
    from: fromDate,
    to: toDate,
  }

  return (
    <section
      aria-label="Khoảng thời gian báo cáo"
      className="flex flex-col gap-4 border-b border-border/70 pb-5 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-3">
        <div className="flex w-full flex-col gap-1.5 sm:w-auto">
          <label htmlFor="dashboard-date-range" className="text-xs font-medium text-muted-foreground">
            Kỳ báo cáo
          </label>
          <DatePicker
            id="dashboard-date-range"
            date={selectedDateRange}
            onDateSelect={onDateRangeChange}
            variant="outline"
            numberOfMonths={2}
            closeOnSelect
            className="h-11 w-full justify-start border-border bg-card px-3.5 text-left font-medium tabular-nums sm:w-auto"
            aria-label="Chọn khoảng thời gian cho tổng quan"
          />
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground sm:pb-3.5">Theo giờ Việt Nam (UTC+7)</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <Button type="button" variant="outline" className="h-11 w-full sm:w-auto" onClick={onReset}>
          Về hôm nay
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2 sm:w-auto"
          disabled={isRefreshing}
          aria-busy={isRefreshing}
          onClick={onRefresh}
        >
          <ArrowsClockwiseIcon className={cn('size-4', isRefreshing && 'motion-safe:animate-spin')} aria-hidden="true" />
          {isRefreshing ? 'Đang tải…' : 'Làm mới'}
        </Button>
      </div>
    </section>
  )
}
