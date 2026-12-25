import DishRankingBarChart from '@/app/manage/dashboard/_components/dish-ranking-bar-chart'
import DishRankingPieChart from '@/app/manage/dashboard/_components/dish-ranking-pie-chart'
import type { DishRankingDataPoint } from '@/app/manage/dashboard/_components/types'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ChartBarIcon } from '@phosphor-icons/react/dist/csr/ChartBar'
import { ChartPieIcon } from '@phosphor-icons/react/dist/csr/ChartPie'
import { FileMagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/FileMagnifyingGlass'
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

  const chartSummary = data.map((dish) => `${dish.name}: ${dish.quantity}`).join('; ')

  return (
    <Card className="flex h-full flex-col shadow-sm">
      <CardHeader className="flex flex-col gap-3 space-y-0 px-4 pt-5 pb-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:px-6 sm:pt-6">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-lg">Món được gọi nhiều</CardTitle>
          <CardDescription className="leading-relaxed">Theo tổng số lượng trong các phiên đã đóng</CardDescription>
        </div>
        <ToggleGroup
          type="single"
          value={chartType}
          variant="outline"
          size="sm"
          aria-label="Kiểu biểu đồ món được gọi nhiều"
          className="flex w-full gap-2 sm:w-auto"
          onValueChange={handleTypeChange}
        >
          <ToggleGroupItem
            value="bar"
            className="h-11 min-h-11 flex-1 gap-1.5 px-3 text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground sm:flex-none"
          >
            <ChartBarIcon aria-hidden="true" />
            Cột
          </ToggleGroupItem>
          <ToggleGroupItem
            value="pie"
            className="h-11 min-h-11 flex-1 gap-1.5 px-3 text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground sm:flex-none"
          >
            <ChartPieIcon aria-hidden="true" />
            Tròn
          </ToggleGroupItem>
        </ToggleGroup>
      </CardHeader>

      <CardContent className="min-w-0 px-4 pb-5 pt-0 sm:px-6 sm:pb-6">
        {data.length === 0 ? (
          <div className="flex h-[300px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 text-center">
            <FileMagnifyingGlassIcon className="size-6 text-muted-foreground" aria-hidden="true" />
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Chưa có món trong các phiên đã đóng của kỳ này.
            </p>
          </div>
        ) : chartType === 'bar' ? (
          <figure aria-label="Biểu đồ món được gọi nhiều">
            <div aria-hidden="true" className="h-[300px] w-full min-w-0">
              <DishRankingBarChart data={data} height={300} />
            </div>
            <figcaption className="sr-only">{chartSummary}</figcaption>
          </figure>
        ) : (
          <figure aria-label="Biểu đồ tròn món được gọi nhiều">
            <div aria-hidden="true" className="w-full min-w-0">
              <DishRankingPieChart data={data} height={260} />
            </div>
            <figcaption className="sr-only">{chartSummary}</figcaption>
          </figure>
        )}
      </CardContent>
    </Card>
  )
}
