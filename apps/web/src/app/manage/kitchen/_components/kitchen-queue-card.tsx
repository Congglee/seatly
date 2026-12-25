import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { getWaitLabel, isLongWaiting } from '@/lib/utils/kitchen-dispatch'
import { getDueLabel, getDueState, getGuestDisplayLabel } from '@/lib/utils/order'
import type { KitchenQueueItemType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'

interface KitchenQueueCardProps {
  item: KitchenQueueItemType
  now: number
  isPending: boolean
  isBusy: boolean
  actionsDisabled: boolean
  onAdvance: (item: KitchenQueueItemType) => void
  onReject: (item: KitchenQueueItemType) => void
}

export default function KitchenQueueCard({
  item,
  now,
  isPending,
  isBusy,
  actionsDisabled,
  onAdvance,
  onReject,
}: KitchenQueueCardProps) {
  const dueState = getDueState(item.dueAt, now)
  const dueLabel = getDueLabel(item.dueAt, now)
  const waitLabel = getWaitLabel(item.createdAt, now)
  const showLongWait = isLongWaiting(item.createdAt, now)
  const isActionDisabled = isPending || isBusy || actionsDisabled
  const primaryAction = KITCHEN_PRIMARY_ACTIONS[item.status]
  const PrimaryIcon = primaryAction?.icon
  const canReject = item.status === 'PENDING' || item.status === 'ACCEPTED'
  const guestLabel = getGuestDisplayLabel(item.session.tableName, item.session.guestDisplayName)
  const dueBadgeVariant = dueState === 'late' ? 'danger' : dueState === 'soon' ? 'warning' : 'neutral'

  return (
    <article
      className={cn(
        'rounded-xl border bg-card p-4 transition-colors',
        dueState === 'late'
          ? 'border-status-danger-border'
          : dueState === 'soon'
            ? 'border-status-warning-border'
            : 'border-border/70',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-base font-semibold wrap-anywhere tabular-nums">{item.session.tableName}</span>
          {guestLabel ? <span className="truncate text-xs text-muted-foreground">{guestLabel}</span> : null}
          <OrderStatusBadge status={item.status} />
          {item.isRushed ? <Badge variant="danger">Gấp</Badge> : null}
          {showLongWait ? (
            <Badge variant="warning" className="font-medium">
              Chờ lâu
            </Badge>
          ) : null}
        </div>
        <Badge variant={dueBadgeVariant} className="shrink-0 text-sm font-semibold tabular-nums">
          {dueLabel}
        </Badge>
      </div>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-xl leading-snug font-semibold wrap-anywhere">{item.nameSnapshot}</h3>
            <span className="text-xl font-bold text-primary-ink tabular-nums">× {item.quantity}</span>
          </div>
          {item.options.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {item.options.map((option) => (
                <Badge
                  key={option.id}
                  variant="outline"
                  className="border-border/60 bg-muted/40 px-2 py-0.5 text-sm font-medium whitespace-normal"
                >
                  {option.optionNameSnapshot}
                </Badge>
              ))}
            </div>
          ) : null}
          {item.note ? (
            <p className="text-base leading-relaxed font-medium wrap-anywhere text-primary-ink">Ghi chú: {item.note}</p>
          ) : null}
          <p className="text-xs text-muted-foreground tabular-nums">
            Gửi lúc {formatDateTimeToTimeString(item.createdAt)} · {waitLabel} · Chuẩn bị ~{item.prepMinutes} phút
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
          {primaryAction && PrimaryIcon ? (
            <Button
              type="button"
              size="lg"
              disabled={isActionDisabled}
              onClick={() => onAdvance(item)}
              className="h-11 min-w-36 justify-center"
            >
              {isPending ? <CircleNotchIcon className="size-4 animate-spin" /> : <PrimaryIcon className="size-4" />}
              {primaryAction.label}
            </Button>
          ) : null}
          {canReject ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isActionDisabled}
              onClick={() => onReject(item)}
              className="h-11 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <XCircleIcon className="size-4" />
              Từ chối
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  )
}
