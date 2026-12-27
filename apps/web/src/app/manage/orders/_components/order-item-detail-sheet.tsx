import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ORDER_ACTOR_LABELS } from '@/constants/order-item-status'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToLocaleString } from '@/lib/utils/date'
import type { TabOrderItemType } from '@seatly/shared'

interface OrderItemDetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: TabOrderItemType | null
}

export default function OrderItemDetailSheet({ open, onOpenChange, item }: OrderItemDetailSheetProps) {
  if (!item) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scroll w-full overflow-y-auto p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border/60 px-5 py-4 text-left">
          <SheetTitle className="text-base">Chi tiết & lịch sử món</SheetTitle>
          <SheetDescription>
            {item.nameSnapshot} x{item.quantity} · {formatCurrency(item.unitPriceVnd * item.quantity)} ·{' '}
            {item.tab.label}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-5 py-4">
          <section className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={item.status} />
              <Badge variant="outline" className="text-xs text-muted-foreground">
                Chuẩn bị ~{item.prepMinutes} phút
              </Badge>
            </div>
            <p className="text-sm text-foreground">
              {formatCurrency(item.unitPriceVnd)} × {item.quantity} ={' '}
              <span className="font-semibold">{formatCurrency(item.unitPriceVnd * item.quantity)}</span>
            </p>
            {item.options.length > 0 ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tuỳ chọn: {item.options.map((option) => option.optionNameSnapshot).join(' · ')}
              </p>
            ) : null}
            {item.note ? (
              <p className="rounded-lg bg-status-warning-surface/60 px-2.5 py-2 text-sm leading-relaxed text-status-warning">
                Ghi chú: {item.note}
              </p>
            ) : null}
          </section>

          <Separator />

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Lịch sử trạng thái</h3>
            <ScrollArea className="max-h-[55vh] pr-2">
              <div className="pl-1.5">
                {item.statusHistory.map((entry, index) => (
                  <div key={entry.id} className="relative pb-3 pl-4 last:pb-0">
                    {index < item.statusHistory.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-[0.6875rem] bottom-[-0.6875rem] left-[0.5px] w-px -translate-x-1/2 bg-border/70"
                      />
                    ) : null}
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 left-[0.5px] z-10 size-2.5 -translate-x-1/2 rounded-full border-2 border-background bg-primary"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <OrderStatusBadge status={entry.toStatus} />
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatDateTimeToLocaleString(entry.occurredAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {ORDER_ACTOR_LABELS[entry.actorType]}
                        {entry.actorName ? ` · ${entry.actorName}` : ''}
                      </p>
                      {entry.note ? (
                        <p className="rounded-md bg-muted/60 px-2 py-1 text-xs leading-relaxed text-foreground">
                          Ghi chú: {entry.note}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}
