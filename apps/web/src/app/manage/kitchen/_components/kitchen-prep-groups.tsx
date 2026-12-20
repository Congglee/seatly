import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { KitchenItemGroup } from '@/lib/utils/kitchen-dispatch'

interface KitchenPrepGroupsProps {
  groups: KitchenItemGroup[]
}

export default function KitchenPrepGroups({ groups }: KitchenPrepGroupsProps) {
  if (groups.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">Chuẩn bị theo nhóm</h2>
        <p className="text-xs text-muted-foreground">
          Gom các dòng món cùng món, tuỳ chọn và ghi chú để bếp chuẩn bị đồng thời; vẫn thao tác từng món ở hàng đợi bên
          dưới.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {groups.map((group) => (
          <Card key={group.key} className="border-primary/20 bg-primary/5">
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="text-base leading-snug font-semibold text-foreground">{group.nameSnapshot}</h3>
                    <Badge variant="secondary" className="px-2.5 font-semibold">
                      Tổng {group.totalQuantity} phần
                    </Badge>
                  </div>
                  {group.options.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {group.options.map((option, index) => (
                        <Badge
                          key={`${option}-${index}`}
                          variant="outline"
                          className="border-border/60 bg-background/70 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
                          {option}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  {group.note ? (
                    <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-xs leading-relaxed font-medium text-amber-800 dark:text-amber-300">
                      Ghi chú: {group.note}
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-2xl leading-none font-semibold text-foreground tabular-nums">
                    {group.totalQuantity}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">phần</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {group.tables.map((table) => (
                  <Badge
                    key={table.tableName}
                    variant="outline"
                    className="border-border/70 bg-background/70 px-2 py-0.5 text-[11px] font-medium text-foreground tabular-nums"
                  >
                    {table.tableName} ×{table.quantity}
                  </Badge>
                ))}
              </div>

              <p className="text-[11px] text-muted-foreground tabular-nums">
                {group.pendingQuantity > 0 ? `${group.pendingQuantity} phần chờ nhận` : null}
                {group.pendingQuantity > 0 && group.preparingQuantity > 0 ? ' · ' : null}
                {group.preparingQuantity > 0 ? `${group.preparingQuantity} phần đang làm` : null}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
