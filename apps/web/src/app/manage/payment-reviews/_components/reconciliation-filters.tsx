import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { DatePicker } from '@/components/ui/date-picker'
import { cn } from '@/lib/utils'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { type DateRange } from 'react-day-picker'

interface ReconciliationFiltersProps {
  fromDate: Date
  toDate: Date
  isRefreshing: boolean
  onDateRangeChange: (range: { from: Date; to: Date }) => void
  onReset: () => void
  onRefresh: () => void
}

export default function ReconciliationFilters({
  fromDate,
  toDate,
  isRefreshing,
  onDateRangeChange,
  onReset,
  onRefresh,
}: ReconciliationFiltersProps) {
  const selectedDateRange: DateRange = {
    from: fromDate,
    to: toDate,
  }

  return (
    <Card className="shadow-sm">
      <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="flex w-full flex-col gap-1.5 sm:w-fit">
            <p className="text-sm font-medium">Khoảng thời gian ghi nhận</p>
            <DatePicker
              id="reconciliation-date-range"
              date={selectedDateRange}
              onDateSelect={onDateRangeChange}
              variant="outline"
              numberOfMonths={2}
              closeOnSelect
              className="h-11 w-full justify-start text-left font-normal sm:w-auto"
              aria-label="Chọn khoảng thời gian đối soát"
            />
          </div>
          <p className="text-xs text-muted-foreground sm:pb-2.5">Ngày tính theo giờ Việt Nam (UTC+7)</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="outline" className="h-11 w-full sm:w-auto" onClick={onReset}>
            Về hôm nay
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full gap-2 sm:w-auto"
            disabled={isRefreshing}
            onClick={onRefresh}
          >
            <ArrowsClockwiseIcon className={cn('size-4', isRefreshing && 'motion-safe:animate-spin')} aria-hidden="true" />
            {isRefreshing ? 'Đang tải…' : 'Làm mới'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
