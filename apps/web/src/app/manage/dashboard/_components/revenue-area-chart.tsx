import ChartTooltip from '@/app/manage/dashboard/_components/chart-tooltip'
import type { ChartConfig } from '@/app/manage/dashboard/_components/types'
import type { MockDashboardRevenueByDateType } from '@/schemas/dashboard.schema'
import { getChartGradientId } from '@/lib/utils/chart'
import { formatCompactCurrency } from '@/lib/utils/currency'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface RevenueAreaChartProps {
  data: MockDashboardRevenueByDateType[]
  xAxisKey: string
  configs: ChartConfig[]
  height?: number
  xAxisFormatter?: (value: string) => string
  valueFormatter?: (value: number, dataKey: string) => string
}

export default function RevenueAreaChart({
  data,
  xAxisKey,
  configs,
  height = 350,
  xAxisFormatter,
  valueFormatter,
}: RevenueAreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
        <defs>
          {configs.map((config) => (
            <linearGradient
              key={config.dataKey}
              id={getChartGradientId('revenue-area', config.dataKey)}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={config.color} stopOpacity={0.4} />
              <stop offset="60%" stopColor={config.color} stopOpacity={0.15} />
              <stop offset="100%" stopColor={config.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <XAxis
          dataKey={xAxisKey}
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={xAxisFormatter}
          tickMargin={16}
        />
        <YAxis
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => formatCompactCurrency(value)}
          width={64}
        />
        <Tooltip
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
            type="monotone"
            dataKey={config.dataKey}
            stroke={config.color}
            strokeWidth={2}
            fill={`url(#${getChartGradientId('revenue-area', config.dataKey)})`}
            activeDot={{
              r: 5,
              strokeWidth: 2,
              stroke: config.color,
              fill: 'var(--background)',
            }}
            animationDuration={800}
            animationEasing="ease-out"
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
