import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { getGuestDisplayLabel } from '@/lib/utils/order'
import type { KitchenQueueItemType } from '@seatly/shared'

interface KitchenReadySectionProps {
  items: KitchenQueueItemType[]
}

export default function KitchenReadySection({ items }: KitchenReadySectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">Món vừa xong · chờ giao</h2>
        <p className="text-xs text-muted-foreground">
          Bếp đã báo xong; nhân viên sẽ mang ra bàn và đánh dấu đã phục vụ.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => {
          const guestLabel = getGuestDisplayLabel(item.session.tableName, item.session.guestDisplayName)

          return (
            <Card key={item.id} className="border-emerald-500/25 bg-emerald-500/5">
              <CardContent className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{item.session.tableName}</Badge>
                    {guestLabel ? <span className="text-xs text-muted-foreground">{guestLabel}</span> : null}
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    Xong lúc {formatDateTimeToTimeString(item.updatedAt)}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{item.nameSnapshot}</h3>
                  <span className="text-xs font-semibold text-muted-foreground tabular-nums">x{item.quantity}</span>
                </div>
                {item.options.length > 0 ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.options.map((option) => option.optionNameSnapshot).join(' · ')}
                  </p>
                ) : null}
                {item.note ? (
                  <p className="text-xs leading-relaxed text-amber-700 dark:text-amber-300">Ghi chú: {item.note}</p>
                ) : null}
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Chờ nhân viên giao ra bàn
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
