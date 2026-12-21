import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import {
  getDueLabel,
  getDueState,
  getGuestDisplayLabel,
  getLatestStatusNote,
  LIVE_ORDER_ITEM_STATUSES,
} from '@/lib/utils/order'
import type { OrderItemType, StaffOrderBatchType } from '@seatly/shared'
import { History, Loader2, Receipt, Truck, XCircle } from 'lucide-react'

interface OrderBatchCardProps {
  batch: StaffOrderBatchType
  pendingItemId: string | null
  onServe: (item: OrderItemType) => void
  onCancel: (item: OrderItemType) => void
  onViewDetails: (item: OrderItemType) => void
  onCheckout?: () => void
}

export default function OrderBatchCard({
  batch,
  pendingItemId,
  onServe,
  onCancel,
  onViewDetails,
  onCheckout,
}: OrderBatchCardProps) {
  const isBusy = pendingItemId !== null
  const guestLabel = getGuestDisplayLabel(batch.session.tableName, batch.session.guestDisplayName)

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold wrap-anywhere tabular-nums">{batch.session.tableName}</h2>
          {guestLabel ? <span className="truncate text-sm font-medium text-foreground">{guestLabel}</span> : null}
          {batch.session.status === 'CLOSED' ? (
            <Badge variant="outline" className="text-xs text-muted-foreground">
              Phiên đã đóng
            </Badge>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <span>Đợt lúc {formatDateTimeToShortLocaleString(batch.createdAt)}</span>
          <span>Người gửi: {batch.createdByName ?? 'Khách'}</span>
          {onCheckout ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={`Thanh toán ${batch.session.tableName}`}
              className="h-11 gap-1.5 rounded-lg px-3 text-sm font-medium"
              onClick={onCheckout}
            >
              <Receipt className="size-3.5" />
              Thanh toán
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="divide-y divide-border/50 p-0 pt-0">
        {batch.orderItems.map((item) => {
          const isClosed = item.status === 'CANCELLED' || item.status === 'REJECTED'
          const isLive = LIVE_ORDER_ITEM_STATUSES.includes(item.status)
          const canServe = item.status === 'READY'
          const canCancel =
            item.status === 'PENDING' ||
            item.status === 'ACCEPTED' ||
            item.status === 'PREPARING' ||
            item.status === 'READY'
          const statusNote = getLatestStatusNote(item)
          const dueState = getDueState(item.dueAt)
          const dueLabel = getDueLabel(item.dueAt)
          const isPending = pendingItemId === item.id

          return (
            <div key={item.id} className={cn('px-4 py-3.5', canServe && 'bg-emerald-500/5')}>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3
                      className={cn(
                        'text-base leading-snug font-semibold wrap-anywhere text-foreground',
                        isClosed && 'text-muted-foreground line-through decoration-muted-foreground/50',
                      )}
                    >
                      {item.nameSnapshot}
                    </h3>
                    <span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-bold text-background tabular-nums">
                      x{item.quantity}
                    </span>
                    <OrderStatusBadge status={item.status} />
                    {isLive && !canServe ? (
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-xs tabular-nums',
                          dueState === 'late'
                            ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
                            : dueState === 'soon'
                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                              : 'border-border/70 bg-muted/30 text-muted-foreground',
                        )}
                      >
                        {dueLabel}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {formatCurrency(item.unitPriceVnd)} × {item.quantity} ={' '}
                      {formatCurrency(item.unitPriceVnd * item.quantity)}
                    </span>
                    {item.options.length > 0 ? (
                      <span>{item.options.map((option) => option.optionNameSnapshot).join(' · ')}</span>
                    ) : null}
                  </div>
                  {item.note ? (
                    <p className="inline-block rounded-md bg-amber-500/10 px-2 py-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                      Ghi chú: {item.note}
                    </p>
                  ) : null}
                  {isClosed && statusNote ? <p className="text-xs text-muted-foreground">Lý do: {statusNote}</p> : null}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end [&_button]:min-h-11">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-9 gap-1.5 px-2.5 text-xs"
                    onClick={() => onViewDetails(item)}
                  >
                    <History className="size-3.5" />
                    Lịch sử
                  </Button>
                  {canServe ? (
                    <Button
                      type="button"
                      size="sm"
                      aria-label={`Xác nhận đã giao ${item.nameSnapshot} cho ${batch.session.tableName}`}
                      className="gap-1.5"
                      disabled={isPending || isBusy}
                      onClick={() => onServe(item)}
                    >
                      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Truck className="size-3.5" />}
                      Xác nhận đã giao
                    </Button>
                  ) : null}
                  {canCancel ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 gap-1.5 border-destructive/30 px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={isPending || isBusy}
                      onClick={() => onCancel(item)}
                    >
                      {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <XCircle className="size-3.5" />}
                      Huỷ
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
