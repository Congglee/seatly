import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import type { ChartConfig } from '@/app/manage/dashboard/_components/types'

interface ChartTooltipProps {
  active?: boolean
  payload?: Array<{
    value: number
    dataKey: string
    payload: Record<string, unknown>
  }>
  labelKey: string
  labelFormatter?: (value: string) => string
  valueFormatter?: (value: number, dataKey: string) => string
  configs: ChartConfig[]
}

export default function ChartTooltip({
  active,
  payload,
  labelKey,
  labelFormatter,
  valueFormatter,
  configs,
}: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null
  }

  const labelValue = String(payload[0]?.payload?.[labelKey] ?? '')
  const formattedLabel = labelFormatter ? labelFormatter(labelValue) : labelValue

  const configMap = new Map(configs.map((config) => [config.dataKey, config]))

  return (
    <div className="overflow-hidden rounded-lg border bg-background shadow-sm">
      <div className="bg-muted px-3 py-2 text-sm text-muted-foreground">{formattedLabel}</div>
      <Separator />
      <div className="space-y-1.5 p-3">
        {payload.map((entry, index) => {
          const config = configMap.get(entry.dataKey)
          if (!config) return null

          const formattedValue = valueFormatter
            ? valueFormatter(entry.value, entry.dataKey)
            : formatCurrency(entry.value)

          return (
            <div key={`${entry.dataKey}-${index}`} className="flex items-center justify-between gap-x-4">
              <div className="flex items-center gap-x-2">
                <div className="size-2 rounded-full" style={{ backgroundColor: config.color }} />
                <span className="text-sm text-muted-foreground">{config.label}</span>
              </div>
              <span className="text-sm font-medium">{formattedValue}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
