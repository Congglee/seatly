import RevenueAreaChart from '@/app/manage/dashboard/_components/revenue-area-chart'
import RevenueBarChart from '@/app/manage/dashboard/_components/revenue-bar-chart'
import RevenueLineChart from '@/app/manage/dashboard/_components/revenue-line-chart'
import type { ChartConfig } from '@/app/manage/dashboard/_components/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { MockDashboardRevenueByDateType } from '@/schemas/dashboard.schema'
import { formatCurrency } from '@/lib/utils/currency'
import { ChartArea, ChartColumn, ChartLine, FileSearch } from 'lucide-react'
import { useState } from 'react'

type ChartType = 'area' | 'line' | 'bar'

const chartConfigs: ChartConfig[] = [
  {
    dataKey: 'revenue',
    label: 'Doanh thu',
    color: 'var(--chart-1)',
  },
]

interface RevenueChartsProps {
  data: MockDashboardRevenueByDateType[]
}

export default function RevenueCharts({ data }: RevenueChartsProps) {
  const [chartType, setChartType] = useState<ChartType>('area')

  const handleTypeChange = (value: string) => {
    if (value === 'area' || value === 'line' || value === 'bar') {
      setChartType(value)
    }
  }

  const valueFormatter = (value: number) => formatCurrency(value)

  return (
    <Card className="flex h-full flex-col drop-shadow-sm">
      <CardHeader className="flex justify-between space-y-2 lg:flex-row lg:items-center lg:space-y-0">
        <div className="space-y-1">
          <CardTitle className="line-clamp-1 text-xl">Doanh thu</CardTitle>
          <CardDescription>Biểu đồ doanh thu theo ngày</CardDescription>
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
        {data.length === 0 ? (
          <div className="flex h-[350px] w-full flex-col items-center justify-center gap-y-4">
            <FileSearch className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Không có dữ liệu cho khoảng thời gian đã chọn</p>
          </div>
        ) : (
          <div className="w-full min-w-[500px]">
            {chartType === 'line' && (
              <RevenueLineChart data={data} xAxisKey="date" configs={chartConfigs} valueFormatter={valueFormatter} />
            )}
            {chartType === 'area' && (
              <RevenueAreaChart data={data} xAxisKey="date" configs={chartConfigs} valueFormatter={valueFormatter} />
            )}
            {chartType === 'bar' && (
              <RevenueBarChart data={data} xAxisKey="date" configs={chartConfigs} valueFormatter={valueFormatter} />
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
