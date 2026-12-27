import OrderStatusBadge from '@/app/guest/orders/_components/order-status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ORDER_ITEM_STATUS_CONFIG } from '@/constants/order-item-status'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { getLatestStatusNote } from '@/lib/utils/order'
import type { TabOrderItemType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'

interface OrderItemCardProps {
  item: TabOrderItemType
  onCancel?: (item: TabOrderItemType) => void
  isCancelling?: boolean
}

export default function OrderItemCard({ item, onCancel, isCancelling = false }: OrderItemCardProps) {
  const statusConfig = ORDER_ITEM_STATUS_CONFIG[item.status]
  const StatusIcon = statusConfig.icon
  const isClosed = item.status === 'REJECTED' || item.status === 'CANCELLED'
  const waitingLabel =
    item.status === 'PENDING'
      ? 'Đang chờ bếp xác nhận'
      : item.status === 'ACCEPTED' || item.status === 'PREPARING'
        ? 'Bếp đang chuẩn bị món'
        : null
  const statusNote = getLatestStatusNote(item)

  return (
    <Card className="shadow-none">
      <CardContent className="p-3.5">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-lg border',
              statusConfig.badgeClassName,
            )}
            data-status={item.status}
          >
            <StatusIcon className="size-4.5" weight="regular" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
              <h3
                className={cn(
                  'text-sm leading-snug font-semibold wrap-anywhere text-foreground',
                  isClosed && 'text-muted-foreground line-through decoration-muted-foreground/50',
                )}
              >
                {item.nameSnapshot}
              </h3>
              <span
                className={cn(
                  'shrink-0 text-sm font-semibold tabular-nums',
                  isClosed ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {formatCurrency(item.unitPriceVnd * item.quantity)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {item.quantity} × {formatCurrency(item.unitPriceVnd)}
              {isClosed && ' · Không tính tiền'}
            </p>
            {item.options.length > 0 ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {item.options.map((option) => option.optionNameSnapshot).join(' · ')}
              </p>
            ) : null}
            {item.note ? (
              <p className="rounded-md bg-status-warning-surface/60 px-2 py-1 text-xs leading-relaxed text-status-warning">
                Ghi chú: {item.note}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <OrderStatusBadge status={item.status} />
              {item.status === 'READY' ? (
                <span className="text-xs font-medium text-status-success">Nhân viên sẽ mang ra bàn</span>
              ) : null}
              {waitingLabel ? <span className="text-xs text-muted-foreground">{waitingLabel}</span> : null}
            </div>
            {isClosed && statusNote ? (
              <p className="text-xs leading-relaxed text-muted-foreground">Lý do: {statusNote}</p>
            ) : null}
          </div>
        </div>
        {item.status === 'PENDING' && onCancel ? (
          <div className="mt-3 flex justify-end border-t border-border/50 pt-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isCancelling}
              onClick={() => onCancel(item)}
              className="h-11 gap-1.5 rounded-lg border-border/60 px-2.5 text-xs"
            >
              {isCancelling ? <CircleNotchIcon className="size-3.5 animate-spin" /> : <XIcon className="size-3.5" />}
              Huỷ món
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
