import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { getDueLabel, getDueState, getLatestStatusNote, LIVE_ORDER_ITEM_STATUSES } from '@/lib/utils/order'
import type { StaffTabOrderBatchType, TabOrderItemType } from '@seatly/shared'
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { BowlSteamIcon } from '@phosphor-icons/react/dist/csr/BowlSteam'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise'
import { DotsThreeVerticalIcon } from '@phosphor-icons/react/dist/csr/DotsThreeVertical'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'

interface OrderItemRowProps {
  batch: StaffTabOrderBatchType
  item: TabOrderItemType
  mode: 'active' | 'history'
  contextLabel: string
  selected: boolean
  pending: boolean
  actionsDisabled: boolean
  onToggleSelected: (checked: boolean) => void
  onServe: () => void
  onCancel: () => void
  onMove: () => void
  onViewDetails: () => void
}

export default function OrderItemRow({
  batch,
  item,
  mode,
  contextLabel,
  selected,
  pending,
  actionsDisabled,
  onToggleSelected,
  onServe,
  onCancel,
  onMove,
  onViewDetails,
}: OrderItemRowProps) {
  const isHistory = mode === 'history'
  const isClosed = item.status === 'CANCELLED' || item.status === 'REJECTED'
  const isLive = LIVE_ORDER_ITEM_STATUSES.includes(item.status)
  const isOpenTab = batch.session.status === 'OPEN' && item.tab.status === 'OPEN'
  const canServe = !isHistory && isOpenTab && item.status === 'READY'
  const canCancel = !isHistory && isOpenTab && ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'].includes(item.status)
  const canMove = !isHistory && isOpenTab && !isClosed
  const canSelect = !isHistory && isOpenTab && isLive
  const statusNote = getLatestStatusNote(item)
  const dueState = getDueState(item.dueAt)
  const dueLabel = getDueLabel(item.dueAt)
  const itemTotal = item.unitPriceVnd * item.quantity

  return (
    <div
      className={cn(
        'flex flex-col gap-2.5 py-3 pr-4 pl-7 transition-colors sm:flex-row sm:items-start sm:justify-between sm:pl-8',
        selected && 'bg-primary/20',
        isClosed && 'bg-muted/10',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {canSelect ? (
          <Checkbox
            checked={selected}
            disabled={actionsDisabled}
            onCheckedChange={(checked) => onToggleSelected(checked === true)}
            aria-label={`Chọn ${item.nameSnapshot} của ${contextLabel}`}
            className="mt-1 size-5"
          />
        ) : null}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3
              className={cn(
                'text-sm leading-snug font-semibold wrap-anywhere text-foreground',
                isClosed && 'text-muted-foreground line-through decoration-muted-foreground/50',
              )}
            >
              {item.nameSnapshot}
            </h3>
            <span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-bold text-background tabular-nums">
              ×{item.quantity}
            </span>
            <OrderStatusBadge status={item.status} />
            {isLive && item.status !== 'READY' ? (
              <Badge
                variant={dueState === 'late' ? 'danger' : dueState === 'soon' ? 'warning' : 'neutral'}
                className="text-xs tabular-nums"
              >
                {dueLabel}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-medium tabular-nums">{formatCurrency(itemTotal)}</span>
            {item.options.length > 0 ? (
              <span className="text-sm font-medium wrap-anywhere text-foreground">
                {item.options.map((option) => option.optionNameSnapshot).join(', ')}
              </span>
            ) : null}
            {item.note ? (
              <span className="text-sm font-medium wrap-anywhere text-primary-ink">Ghi chú: {item.note}</span>
            ) : null}
            {isClosed && statusNote ? <span>Lý do: {statusNote}</span> : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
        {canServe ? (
          <Button
            type="button"
            size="sm"
            className="h-11 gap-1.5"
            disabled={pending || actionsDisabled}
            aria-label={`Xác nhận đã giao ${item.nameSnapshot} cho ${contextLabel}`}
            onClick={onServe}
          >
            {pending ? <CircleNotchIcon className="size-4 animate-spin" /> : <BowlSteamIcon className="size-4" />}
            Giao món
          </Button>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              aria-label={`Thao tác ${item.nameSnapshot} của ${contextLabel}`}
            >
              <DotsThreeVerticalIcon className="size-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem className="min-h-11 gap-2" onSelect={onViewDetails}>
              <ClockCounterClockwiseIcon className="size-4" />
              Lịch sử món
            </DropdownMenuItem>
            {canMove || canCancel ? <DropdownMenuSeparator /> : null}
            {canMove ? (
              <DropdownMenuItem className="min-h-11 gap-2" disabled={actionsDisabled} onSelect={onMove}>
                <ArrowsLeftRightIcon className="size-4" />
                Chuyển nhóm
              </DropdownMenuItem>
            ) : null}
            {canCancel ? (
              <DropdownMenuItem
                variant="destructive"
                className="min-h-11 gap-2"
                disabled={actionsDisabled}
                onSelect={onCancel}
              >
                <XCircleIcon className="size-4" />
                Huỷ món
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
