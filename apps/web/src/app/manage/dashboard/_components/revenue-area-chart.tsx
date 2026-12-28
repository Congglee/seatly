import ChartTooltip from '@/app/manage/dashboard/_components/chart-tooltip'
import type { ChartConfig, RevenueChartPoint } from '@/app/manage/dashboard/_components/types'
import { formatCompactCurrency } from '@/lib/utils/currency'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface RevenueAreaChartProps {
  data: RevenueChartPoint[]
  xAxisKey: string
  configs: ChartConfig[]
  height?: number
  xAxisFormatter?: (value: string) => string
  valueFormatter?: (value: number) => string
}

export default function RevenueAreaChart({
  data,
  xAxisKey,
  configs,
  height = 300,
  xAxisFormatter,
  valueFormatter,
}: RevenueAreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart
        data={data}
        margin={{
          top: 8,
          right: 8,
          bottom: 0,
          left: 0,
        }}
      >
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey={xAxisKey}
          padding={{ left: 12, right: 12 }}
          tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          tickLine={false}
          axisLine={false}
          interval={data.length === 1 ? 0 : 'preserveStartEnd'}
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
          isAnimationActive={false}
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
          <Area
            key={config.dataKey}
            type="linear"
            dataKey={config.dataKey}
            stroke={config.color}
            strokeWidth={2}
            fill={config.color}
            fillOpacity={0.12}
            dot={{
              r: 3,
              strokeWidth: 2,
              stroke: config.color,
              fill: 'var(--background)',
            }}
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: config.color,
              fill: 'var(--background)',
            }}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
