import OrderStatusBadge from '@/components/order-status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Separator } from '@/components/ui/separator'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import type { KitchenQueueItemType } from '@seatly/shared'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'

interface KitchenHistorySectionProps {
  items: KitchenQueueItemType[]
}

export default function KitchenHistorySection({ items }: KitchenHistorySectionProps) {
  return (
    <Card className="overflow-hidden">
      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto w-full justify-between rounded-none px-4 py-3 text-sm font-medium"
          >
            Vừa hoàn thành gần đây ({items.length})
            <CaretDownIcon />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <Separator />
          <CardContent className="divide-y divide-border/60 p-0">
            {items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">{item.session.tableName}</span>
                  <span className="truncate text-sm text-foreground">
                    {item.nameSnapshot} <span className="text-muted-foreground">x{item.quantity}</span>
                  </span>
                  <OrderStatusBadge status={item.status} />
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDateTimeToTimeString(item.updatedAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
