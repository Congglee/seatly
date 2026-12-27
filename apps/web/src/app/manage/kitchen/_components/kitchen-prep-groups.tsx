import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import type { KitchenItemGroup } from '@/lib/utils/kitchen-dispatch'
import { getTableTabLabel } from '@/lib/utils/order'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'

interface KitchenPrepGroupsProps {
  groups: KitchenItemGroup[]
}

export default function KitchenPrepGroups({ groups }: KitchenPrepGroupsProps) {
  if (groups.length === 0) return null

  return (
    <Card className="overflow-hidden shadow-none">
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 w-full justify-between rounded-none px-4 py-3 text-sm font-medium"
          >
            <span className="text-left">
              Gom món trùng để nấu chung ({groups.length})
              <span className="block text-xs font-normal text-muted-foreground">
                Các dòng cùng món, tuỳ chọn và ghi chú đang chờ xử lý
              </span>
            </span>
            <CaretDownIcon className="size-4 shrink-0" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Separator />
          <div className="divide-y divide-border/60">
            {groups.map((group) => (
              <div key={group.key} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-sm leading-snug font-semibold text-foreground">{group.nameSnapshot}</h3>
                    {group.options.length > 0 ? (
                      <p className="text-xs text-muted-foreground">{group.options.join(', ')}</p>
                    ) : null}
                    {group.note ? (
                      <p className="text-xs leading-relaxed font-medium text-status-warning">Ghi chú: {group.note}</p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xl leading-none font-semibold text-foreground tabular-nums">
                      {group.totalQuantity}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">phần</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {group.tables.map((table) => (
                    <Badge
                      key={`${table.tableName}:${table.tabLabel}`}
                      variant="outline"
                      className="border-border/70 bg-background/70 px-2 py-0.5 text-xs font-medium text-foreground tabular-nums"
                    >
                      {getTableTabLabel(table.tableName, table.tabLabel)} ×{table.quantity}
                    </Badge>
                  ))}
                </div>

                <p className="text-xs text-muted-foreground tabular-nums">
                  {[
                    group.pendingQuantity > 0 && `${group.pendingQuantity} phần chờ nhận`,
                    group.acceptedQuantity > 0 && `${group.acceptedQuantity} phần đã nhận`,
                    group.preparingQuantity > 0 && `${group.preparingQuantity} phần đang làm`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
