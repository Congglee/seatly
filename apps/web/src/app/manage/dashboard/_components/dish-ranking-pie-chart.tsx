import type { DishRankingDataPoint } from '@/app/manage/dashboard/_components/types'
import { Separator } from '@/components/ui/separator'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

const DISH_RANKING_CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

interface DishRankingPieChartProps {
  data: DishRankingDataPoint[]
  height?: number
}

export default function DishRankingPieChart({ data, height = 260 }: DishRankingPieChartProps) {
  return (
    <div className="flex h-full flex-col">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Tooltip
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const entry = payload[0]
                const dishName = String(entry.name ?? '')
                const colorIndex = data.findIndex((dish) => dish.name === dishName)

                return (
                  <div className="overflow-hidden rounded-lg border bg-background shadow-sm">
                    <div className="bg-muted px-3 py-2 text-sm text-muted-foreground">{dishName}</div>
                    <Separator />
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-x-4">
                        <div className="flex items-center gap-x-2">
                          <div
                            className="size-2 rounded-full"
                            style={{
                              backgroundColor: DISH_RANKING_CHART_COLORS[colorIndex % DISH_RANKING_CHART_COLORS.length],
                            }}
                          />
                          <span className="text-sm text-muted-foreground">Số lượng</span>
                        </div>
                        <span className="text-sm font-medium tabular-nums">{Number(entry.value ?? 0)}</span>
                      </div>
                    </div>
                  </div>
                )
              }

              return null
            }}
          />
          <Pie
            data={data}
            dataKey="quantity"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="46%"
            outerRadius="72%"
            strokeWidth={2}
            stroke="var(--background)"
            animationDuration={600}
            animationEasing="ease-out"
            paddingAngle={2}
          >
            {data.map((dish, index) => (
              <Cell
                key={dish.id}
                fill={DISH_RANKING_CHART_COLORS[index % DISH_RANKING_CHART_COLORS.length]}
                className="transition-opacity duration-200 hover:opacity-80"
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <ul className="mt-3 space-y-2" aria-label="Số lượng từng món">
        {data.map((dish, index) => (
          <li key={dish.id} className="flex items-start justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1 size-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: DISH_RANKING_CHART_COLORS[index % DISH_RANKING_CHART_COLORS.length],
                }}
              />
              <span className="leading-relaxed break-words text-muted-foreground">{dish.name}</span>
            </span>
            <span className="shrink-0 font-semibold text-foreground tabular-nums">{dish.quantity}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
