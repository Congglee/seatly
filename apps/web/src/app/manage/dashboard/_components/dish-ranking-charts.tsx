import DishRankingBarChart from '@/app/manage/dashboard/_components/dish-ranking-bar-chart'
import DishRankingPieChart from '@/app/manage/dashboard/_components/dish-ranking-pie-chart'
import type { DishRankingDataPoint } from '@/app/manage/dashboard/_components/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ChartColumn, ChartPie, FileSearch } from 'lucide-react'
import { useState } from 'react'

type DishChartType = 'bar' | 'pie'

interface DishRankingChartsProps {
  data: DishRankingDataPoint[]
}

export default function DishRankingCharts({ data }: DishRankingChartsProps) {
  const [chartType, setChartType] = useState<DishChartType>('bar')

  const handleTypeChange = (value: string) => {
    if (value === 'bar' || value === 'pie') {
      setChartType(value)
    }
  }

  return (
    <Card className="flex h-full flex-col shadow-sm">
      <CardHeader className="flex justify-between space-y-2 lg:flex-row lg:items-center lg:space-y-0">
        <div className="space-y-1">
          <CardTitle className="line-clamp-1 text-lg">Top món</CardTitle>
          <CardDescription>Theo tổng số lượng trong các phiên đã đóng</CardDescription>
        </div>
        <Select value={chartType} onValueChange={handleTypeChange}>
          <SelectTrigger className="h-9 rounded-md border px-3 lg:w-[180px] dark:border-neutral-600">
            <SelectValue placeholder="Chọn loại biểu đồ" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="bar">
              <div className="flex items-center">
                <ChartColumn className="mr-2 size-4 shrink-0" />
                <p className="line-clamp-1">Biểu đồ cột</p>
              </div>
            </SelectItem>
            <SelectItem value="pie">
              <div className="flex items-center">
                <ChartPie className="mr-2 size-4 shrink-0" />
                <p className="line-clamp-1">Biểu đồ tròn</p>
              </div>
            </SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent className="flex-1">
        {data.length === 0 ? (
          <div className="flex h-[350px] w-full flex-col items-center justify-center gap-y-4">
            <FileSearch className="size-6 text-muted-foreground" aria-hidden="true" />
            <p className="px-4 text-center text-sm text-muted-foreground">
              Chưa có món trong các phiên đã đóng của khoảng này
            </p>
          </div>
        ) : chartType === 'bar' ? (
          <DishRankingBarChart data={data} />
        ) : (
          <DishRankingPieChart data={data} />
        )}
      </CardContent>
    </Card>
  )
}
