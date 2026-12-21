import ChartTooltip from '@/app/manage/dashboard/_components/chart-tooltip'
import type { ChartConfig, RevenueChartPoint } from '@/app/manage/dashboard/_components/types'
import { getChartGradientId } from '@/lib/utils/chart'
import { formatCompactCurrency } from '@/lib/utils/currency'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface RevenueBarChartProps {
  data: RevenueChartPoint[]
  xAxisKey: string
  configs: ChartConfig[]
  height?: number
  xAxisFormatter?: (value: string) => string
  valueFormatter?: (value: number) => string
}

export default function RevenueBarChart({
  data,
  xAxisKey,
  configs,
  height = 300,
  xAxisFormatter,
  valueFormatter,
}: RevenueBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data}>
        <defs>
          {configs.map((config) => (
            <linearGradient
              key={config.dataKey}
              id={getChartGradientId('revenue-bar', config.dataKey)}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={config.color} stopOpacity={1} />
              <stop offset="100%" stopColor={config.color} stopOpacity={0.6} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey={xAxisKey}
          tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={24}
          tickFormatter={xAxisFormatter}
          tickMargin={12}
        />
        <YAxis
          tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => formatCompactCurrency(value)}
          width={56}
        />
        <Tooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.3 }}
          content={
            <ChartTooltip
              labelKey={xAxisKey}
              labelFormatter={xAxisFormatter}
              valueFormatter={valueFormatter}
              configs={configs}
            />
          }
        />
        {configs.map((config) => (
          <Bar
            key={config.dataKey}
            dataKey={config.dataKey}
            fill={`url(#${getChartGradientId('revenue-bar', config.dataKey)})`}
            radius={[6, 6, 0, 0]}
            animationDuration={600}
            animationEasing="ease-out"
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
