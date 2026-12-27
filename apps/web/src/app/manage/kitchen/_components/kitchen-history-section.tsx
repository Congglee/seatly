import OrderStatusBadge from '@/components/order-status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { groupKitchenHistoryByTableTab } from '@/lib/utils/kitchen-dispatch'
import { getTableTabLabel } from '@/lib/utils/order'
import type { KitchenTabQueueItemType } from '@seatly/shared'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'

interface KitchenHistorySectionProps {
  items: KitchenTabQueueItemType[]
}

export default function KitchenHistorySection({ items }: KitchenHistorySectionProps) {
  const groups = groupKitchenHistoryByTableTab(items)

  return (
    <Card className="overflow-hidden shadow-none">
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 w-full justify-between rounded-none px-4 py-3 text-sm font-medium"
          >
            Vừa hoàn thành gần đây ({items.length})
            <CaretDownIcon className="size-4" />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Separator />
          <div className="divide-y divide-border/60">
            {groups.map((group) => (
              <div key={group.key} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {getTableTabLabel(group.tableName, group.tabLabel)}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">{group.items.length} món</span>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDateTimeToTimeString(group.items[0].updatedAt)}
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5 pl-3">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="truncate text-sm text-foreground">
                          {item.nameSnapshot}{' '}
                          <span className="text-xs text-muted-foreground tabular-nums">×{item.quantity}</span>
                        </span>
                        <OrderStatusBadge status={item.status} />
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatDateTimeToTimeString(item.updatedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
