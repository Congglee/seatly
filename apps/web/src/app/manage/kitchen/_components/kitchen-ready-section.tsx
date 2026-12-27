import { Card } from '@/components/ui/card'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { groupKitchenReadyByTableTab } from '@/lib/utils/kitchen-dispatch'
import { getGuestDisplayLabel, getTableTabLabel } from '@/lib/utils/order'
import type { KitchenTabQueueItemType } from '@seatly/shared'

interface KitchenReadySectionProps {
  items: KitchenTabQueueItemType[]
}

export default function KitchenReadySection({ items }: KitchenReadySectionProps) {
  const groups = groupKitchenReadyByTableTab(items)

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">Món bếp đã xong, chờ giao</h2>
        <p className="text-xs text-muted-foreground">Nhân viên mang ra bàn và đánh dấu đã giao.</p>
      </div>
      <Card className="overflow-hidden border-status-success-border shadow-none">
        <div className="divide-y divide-border/60">
          {groups.map((group) => {
            const guestLabel = getGuestDisplayLabel(group.tableName, group.guestDisplayName)

            return (
              <div key={group.key} className="space-y-2 bg-status-success-surface/30 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {getTableTabLabel(group.tableName, group.tabLabel)}
                    </h3>
                    {guestLabel ? <span className="truncate text-xs text-muted-foreground">{guestLabel}</span> : null}
                    <span className="text-xs text-muted-foreground tabular-nums">{group.items.length} món</span>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Mới nhất {formatDateTimeToTimeString(group.items[group.items.length - 1].updatedAt)}
                  </span>
                </div>

                <ul className="space-y-1.5 pl-3">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="min-w-0 text-sm">
                        <span className="font-medium text-foreground">{item.nameSnapshot}</span>
                        <span className="ml-1.5 text-xs font-semibold text-muted-foreground tabular-nums">
                          ×{item.quantity}
                        </span>
                        {item.options.length > 0 ? (
                          <span className="block text-sm font-medium wrap-anywhere text-primary-ink">
                            {item.options.map((option) => option.optionNameSnapshot).join(', ')}
                          </span>
                        ) : null}
                        {item.note ? (
                          <span className="block text-sm leading-relaxed font-medium wrap-anywhere text-primary-ink">
                            Ghi chú: {item.note}
                          </span>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        Xong lúc {formatDateTimeToTimeString(item.updatedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </Card>
    </section>
  )
}
