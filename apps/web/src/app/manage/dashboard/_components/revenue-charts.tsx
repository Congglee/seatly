import RevenueAreaChart from '@/app/manage/dashboard/_components/revenue-area-chart'
import RevenueBarChart from '@/app/manage/dashboard/_components/revenue-bar-chart'
import RevenueLineChart from '@/app/manage/dashboard/_components/revenue-line-chart'
import type { ChartConfig, RevenueChartPoint } from '@/app/manage/dashboard/_components/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateKeyLabel } from '@/lib/utils/date'
import { ChartArea, ChartColumn, ChartLine, FileSearch } from 'lucide-react'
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
  const hasRevenue = data.some((item) => item.revenue > 0)

  const handleTypeChange = (value: string) => {
    if (value === 'area' || value === 'line' || value === 'bar') {
      setChartType(value)
    }
  }

  const xAxisFormatter = (value: string) => formatDateKeyLabel(value, { short: true })
  const valueFormatter = (value: number) => formatCurrency(value)

  return (
    <Card className="flex h-full flex-col shadow-sm">
      <CardHeader className="flex justify-between space-y-2 lg:flex-row lg:items-center lg:space-y-0">
        <div className="space-y-1">
          <CardTitle className="line-clamp-1 text-lg">Doanh thu theo ngày</CardTitle>
          <CardDescription>Thực nhận tại thời điểm xác nhận thanh toán (giờ Việt Nam)</CardDescription>
        </div>
        <Select value={chartType} onValueChange={handleTypeChange}>
          <SelectTrigger className="h-9 rounded-md border px-3 lg:w-[180px] dark:border-neutral-600">
            <SelectValue placeholder="Chọn loại biểu đồ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="area">
              <div className="flex items-center">
                <ChartArea className="mr-2 size-4 shrink-0" />
                <p className="line-clamp-1">Biểu đồ vùng</p>
              </div>
            </SelectItem>
            <SelectItem value="line">
              <div className="flex items-center">
                <ChartLine className="mr-2 size-4 shrink-0" />
                <p className="line-clamp-1">Biểu đồ đường</p>
              </div>
            </SelectItem>
            <SelectItem value="bar">
              <div className="flex items-center">
                <ChartColumn className="mr-2 size-4 shrink-0" />
                <p className="line-clamp-1">Biểu đồ cột</p>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="scroll flex-1 overflow-auto">
        {!hasRevenue ? (
          <div className="flex h-[350px] w-full flex-col items-center justify-center gap-y-4">
            <FileSearch className="size-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">Chưa có thanh toán trong khoảng thời gian đã chọn</p>
          </div>
        ) : (
          <div className="w-full min-w-[500px]">
            {chartType === 'line' && (
              <RevenueLineChart
                data={data}
                xAxisKey="date"
                configs={chartConfigs}
                xAxisFormatter={xAxisFormatter}
                valueFormatter={valueFormatter}
              />
            )}
            {chartType === 'area' && (
              <RevenueAreaChart
                data={data}
                xAxisKey="date"
                configs={chartConfigs}
                xAxisFormatter={xAxisFormatter}
                valueFormatter={valueFormatter}
              />
            )}
            {chartType === 'bar' && (
              <RevenueBarChart
                data={data}
                xAxisKey="date"
                configs={chartConfigs}
                xAxisFormatter={xAxisFormatter}
                valueFormatter={valueFormatter}
              />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
