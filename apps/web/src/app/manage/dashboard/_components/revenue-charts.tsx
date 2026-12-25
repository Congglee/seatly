import RevenueAreaChart from '@/app/manage/dashboard/_components/revenue-area-chart'
import RevenueBarChart from '@/app/manage/dashboard/_components/revenue-bar-chart'
import RevenueLineChart from '@/app/manage/dashboard/_components/revenue-line-chart'
import type { ChartConfig, RevenueChartPoint } from '@/app/manage/dashboard/_components/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateKeyLabel } from '@/lib/utils/date'
import { ChartBarIcon } from '@phosphor-icons/react/dist/csr/ChartBar'
import { ChartLineIcon } from '@phosphor-icons/react/dist/csr/ChartLine'
import { ChartLineUpIcon } from '@phosphor-icons/react/dist/csr/ChartLineUp'
import { FileMagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/FileMagnifyingGlass'
import { useState } from 'react'

type ChartType = 'area' | 'line' | 'bar'

const chartConfigs: ChartConfig[] = [
  {
    dataKey: 'revenue',
    label: 'Thực nhận',
    color: 'var(--chart-1)',
  },
]

interface RevenueChartsProps {
  data: RevenueChartPoint[]
}

export default function RevenueCharts({ data }: RevenueChartsProps) {
  const [chartType, setChartType] = useState<ChartType>('area')

  const handleTypeChange = (value: string) => {
    if (value === 'area' || value === 'line' || value === 'bar') {
      setChartType(value)
    }
  }

  const xAxisFormatter = (value: string) => formatDateKeyLabel(value, { short: true })
  const valueFormatter = (value: number) => formatCurrency(value)
  const chartSummary = data
    .map(
      (item) =>
        `${formatDateKeyLabel(item.date)}: ${formatCurrency(item.revenue)}, ${item.paidSessionCount} phiên đã thanh toán`,
    )
    .join('; ')

  return (
    <Card className="flex h-full flex-col shadow-sm">
      <CardHeader className="flex flex-col gap-3 space-y-0 px-4 pt-5 pb-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:px-6 sm:pt-6">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-lg">Doanh thu theo ngày</CardTitle>
          <CardDescription className="leading-relaxed">
            Thực nhận khi xác nhận thanh toán · giờ Việt Nam
          </CardDescription>
        </div>
        <ToggleGroup
          type="single"
          value={chartType}
          variant="outline"
          size="sm"
          aria-label="Kiểu biểu đồ doanh thu"
          className="flex w-full gap-2 sm:w-auto"
          onValueChange={handleTypeChange}
        >
          <ToggleGroupItem
            value="area"
            className="h-11 min-h-11 flex-1 gap-1.5 px-3 text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground sm:flex-none"
          >
            <ChartLineUpIcon aria-hidden="true" />
            Vùng
          </ToggleGroupItem>
          <ToggleGroupItem
            value="line"
            className="h-11 min-h-11 flex-1 gap-1.5 px-3 text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground sm:flex-none"
          >
            <ChartLineIcon aria-hidden="true" />
            Đường
          </ToggleGroupItem>
          <ToggleGroupItem
            value="bar"
            className="h-11 min-h-11 flex-1 gap-1.5 px-3 text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground sm:flex-none"
          >
            <ChartBarIcon aria-hidden="true" />
            Cột
          </ToggleGroupItem>
        </ToggleGroup>
      </CardHeader>
      <CardContent className="min-w-0 px-4 pb-5 pt-0 sm:px-6 sm:pb-6">
        {data.length === 0 ? (
          <div className="flex h-[300px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 text-center">
            <FileMagnifyingGlassIcon className="size-6 text-muted-foreground" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium">Không có dữ liệu doanh thu trong kỳ này</p>
              <p className="text-xs leading-relaxed text-muted-foreground">Thử đổi kỳ báo cáo để xem dữ liệu khác.</p>
            </div>
          </div>
        ) : (
          <figure aria-label="Biểu đồ doanh thu theo ngày">
            <div aria-hidden="true" className="h-[300px] w-full min-w-0">
              {chartType === 'line' && (
                <RevenueLineChart
                  data={data}
                  xAxisKey="date"
                  height={300}
                  configs={chartConfigs}
                  xAxisFormatter={xAxisFormatter}
                  valueFormatter={valueFormatter}
                />
              )}
              {chartType === 'area' && (
                <RevenueAreaChart
                  data={data}
                  xAxisKey="date"
                  height={300}
                  configs={chartConfigs}
                  xAxisFormatter={xAxisFormatter}
                  valueFormatter={valueFormatter}
                />
              )}
              {chartType === 'bar' && (
                <RevenueBarChart
                  data={data}
                  xAxisKey="date"
                  height={300}
                  configs={chartConfigs}
                  xAxisFormatter={xAxisFormatter}
                  valueFormatter={valueFormatter}
                />
              )}
            </div>
            <figcaption className="sr-only">{chartSummary}</figcaption>
          </figure>
        )}
      </CardContent>
    </Card>
  )
}
