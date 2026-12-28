import type { DishRankingDataPoint } from '@/app/manage/dashboard/_components/types'
import { Separator } from '@/components/ui/separator'
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface DishRankingBarChartProps {
  data: DishRankingDataPoint[]
  height?: number
}

const formatDishName = (name: string) => (name.length > 17 ? `${name.slice(0, 16)}…` : name)

export default function DishRankingBarChart({ data, height = 300 }: DishRankingBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{
          top: 0,
          right: 28,
          left: 0,
          bottom: 0,
        }}
      >
        <defs>
          <linearGradient id="dishBarGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.5} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={1} />
          </linearGradient>
        </defs>
        <XAxis type="number" hide />
        <YAxis
          dataKey="name"
          type="category"
          tickLine={false}
          axisLine={false}
          width={110}
          orientation="left"
          tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          tickFormatter={(value: string) => formatDishName(value)}
        />
        <Tooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.3 }}
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              return (
                <div className="overflow-hidden rounded-lg border bg-background shadow-sm">
                  <div className="bg-muted px-3 py-2 text-sm text-muted-foreground">
                    {String(payload[0].payload?.name ?? '')}
                  </div>
                  <Separator />
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-x-4">
                      <div className="flex items-center gap-x-2">
                        <div className="size-2 rounded-full bg-[var(--chart-1)]" />
                        <span className="text-sm text-muted-foreground">Số lượng</span>
                      </div>
                      <span className="text-sm font-medium tabular-nums">{Number(payload[0].value ?? 0)}</span>
                    </div>
                  </div>
                </div>
              )
            }

            return null
          }}
        />
        <Bar
          dataKey="quantity"
          fill="url(#dishBarGradient)"
          barSize={28}
          radius={[0, 6, 6, 0]}
          animationDuration={600}
          animationEasing="ease-out"
        >
          <LabelList
            dataKey="quantity"
            position="right"
            offset={8}
            fill="var(--foreground)"
            fontSize={12}
            fontWeight={600}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
