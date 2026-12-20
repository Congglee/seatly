import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { getWaitLabel, isLongWaiting } from '@/lib/utils/kitchen-dispatch'
import { getDueLabel, getDueState, getGuestDisplayLabel } from '@/lib/utils/order'
import type { KitchenQueueItemType } from '@seatly/shared'
import { Loader2, XCircle } from 'lucide-react'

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
  const dueBadgeClassName =
    dueState === 'late'
      ? 'border-red-500/30 bg-red-500/12 text-red-700 dark:text-red-300'
      : dueState === 'soon'
        ? 'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300'
        : 'border-border/70 bg-muted/40 text-muted-foreground'

  return (
    <article
      className={cn(
        'rounded-2xl border bg-card p-4 shadow-sm transition-colors',
        dueState === 'late' ? 'border-red-500/35' : dueState === 'soon' ? 'border-amber-500/35' : 'border-border/70',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Badge variant="secondary" className="px-2.5 font-semibold">
            {item.session.tableName}
          </Badge>
          {guestLabel ? <span className="truncate text-xs text-muted-foreground">{guestLabel}</span> : null}
          <OrderStatusBadge status={item.status} />
          {item.isRushed ? <Badge className="border-transparent bg-red-600 text-white">Gấp</Badge> : null}
          {showLongWait ? (
            <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
              Chờ lâu
            </Badge>
          ) : null}
        </div>
        <Badge variant="outline" className={cn('shrink-0 font-semibold tabular-nums', dueBadgeClassName)}>
          {dueLabel}
        </Badge>
      </div>

      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-base leading-snug font-semibold text-foreground">{item.nameSnapshot}</h3>
            <span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-bold text-background tabular-nums">
              x{item.quantity}
            </span>
          </div>
          {item.options.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {item.options.map((option) => (
                <Badge
                  key={option.id}
                  variant="outline"
                  className="border-border/60 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                >
                  {option.optionNameSnapshot}
                </Badge>
              ))}
            </div>
          ) : null}
          {item.note ? (
            <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-xs leading-relaxed font-medium text-amber-800 dark:text-amber-300">
              Ghi chú: {item.note}
            </p>
          ) : null}
          <p className="text-[11px] text-muted-foreground tabular-nums">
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
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <PrimaryIcon className="size-4" />}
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
              className="h-10 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <XCircle className="size-4" />
              Từ chối
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  )
}
