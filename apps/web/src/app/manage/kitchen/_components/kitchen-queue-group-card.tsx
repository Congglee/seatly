import OrderStatusBadge from '@/components/order-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { getWaitLabel, isLongWaiting, type KitchenTableGroup } from '@/lib/utils/kitchen-dispatch'
import { getDueLabel, getDueState, getGuestDisplayLabel, getTableTabLabel } from '@/lib/utils/order'
import type { KitchenTabQueueItemType, KitchenUpdateOrderItemStatusBodyType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { DotsThreeVerticalIcon } from '@phosphor-icons/react/dist/csr/DotsThreeVertical'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'

type KitchenAdvanceStatus = Exclude<KitchenUpdateOrderItemStatusBodyType['status'], 'REJECTED'>
type ActiveKitchenItemStatus = Extract<KitchenTabQueueItemType['status'], 'PENDING' | 'ACCEPTED' | 'PREPARING'>

const BULK_STATUSES: ActiveKitchenItemStatus[] = ['PENDING', 'ACCEPTED', 'PREPARING']

interface KitchenQueueGroupCardProps {
  group: KitchenTableGroup
  now: number
  selectedItemIds: ReadonlySet<string>
  pendingItemId: string | null
  pendingBulkKey: string | null
  actionsDisabled: boolean
  onToggleItems: (itemIds: string[], checked: boolean) => void
  onAdvance: (item: KitchenTabQueueItemType) => void
  onBulkAdvance: (items: KitchenTabQueueItemType[], nextStatus: KitchenAdvanceStatus) => void
  onReject: (item: KitchenTabQueueItemType) => void
}

export default function KitchenQueueGroupCard({
  group,
  now,
  selectedItemIds,
  pendingItemId,
  pendingBulkKey,
  actionsDisabled,
  onToggleItems,
  onAdvance,
  onBulkAdvance,
  onReject,
}: KitchenQueueGroupCardProps) {
  const guestLabel = getGuestDisplayLabel(group.tableName, group.guestDisplayName)
  const contextLabel = getTableTabLabel(group.tableName, group.tabLabel)
  const urgentItem = group.items[0]
  const groupDueState = urgentItem ? getDueState(urgentItem.dueAt, now) : 'normal'
  const groupDueLabel = urgentItem ? getDueLabel(urgentItem.dueAt, now) : ''
  const pendingCount = group.items.filter((item) => item.status === 'PENDING').length
  const acceptedCount = group.items.filter((item) => item.status === 'ACCEPTED').length
  const preparingCount = group.items.filter((item) => item.status === 'PREPARING').length
  const isBusy = pendingItemId !== null || pendingBulkKey !== null || actionsDisabled
  const selectedCount = group.items.filter((item) => selectedItemIds.has(item.id)).length
  const allSelected = group.items.length > 0 && selectedCount === group.items.length
  const someSelected = selectedCount > 0 && !allSelected

  const bulkActions = BULK_STATUSES.map((status) => {
    const items = group.items.filter((item) => item.status === status)
    const action = KITCHEN_PRIMARY_ACTIONS[status]

    if (items.length <= 1 || !action) return null

    return {
      status,
      items,
      action,
      key: `${group.key}:${action.nextStatus}`,
    }
  }).filter((entry): entry is NonNullable<typeof entry> => entry !== null)

  return (
    <article
      className={cn(
        'overflow-hidden rounded-lg border bg-card',
        groupDueState === 'late'
          ? 'border-status-danger-border'
          : groupDueState === 'soon'
            ? 'border-status-warning-border'
            : 'border-border/70',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {group.items.length > 1 && (
            <Checkbox
              checked={allSelected ? true : someSelected ? 'indeterminate' : false}
              disabled={isBusy}
              onCheckedChange={(checked) =>
                onToggleItems(
                  group.items.map((item) => item.id),
                  checked === true,
                )
              }
              aria-label={`Chọn tất cả món trong ${contextLabel}`}
              className="mt-1 size-5"
            />
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base leading-snug font-semibold wrap-anywhere text-foreground">{contextLabel}</h3>
              {guestLabel ? <span className="truncate text-xs text-muted-foreground">{guestLabel}</span> : null}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {group.items.length} món
              {pendingCount > 0 ? ` · ${pendingCount} chờ nhận` : ''}
              {acceptedCount > 0 ? ` · ${acceptedCount} đã nhận` : ''}
              {preparingCount > 0 ? ` · ${preparingCount} đang làm` : ''}
            </p>
          </div>
        </div>
        <Badge
          variant={groupDueState === 'late' ? 'danger' : groupDueState === 'soon' ? 'warning' : 'neutral'}
          className="shrink-0 text-sm font-semibold tabular-nums"
        >
          {group.items.length > 1 ? `Hạn gần nhất: ${groupDueLabel}` : groupDueLabel}
        </Badge>
      </div>

      {bulkActions.length > 0 ? (
        <div className="flex flex-wrap gap-2 border-b border-border/60 bg-card px-4 py-2.5">
          {bulkActions.map(({ status, items, action, key }) => {
            const ActionIcon = action.icon
            const isActionPending = pendingBulkKey === key
            const isPreparing = status === 'PREPARING'

            return (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={isPreparing ? 'default' : 'outline'}
                className="h-11 gap-1.5"
                disabled={isBusy}
                onClick={() => onBulkAdvance(items, action.nextStatus)}
              >
                {isActionPending ? (
                  <CircleNotchIcon className="size-4 animate-spin" />
                ) : (
                  <ActionIcon className="size-4" />
                )}
                {action.bulkLabel} ({items.length})
              </Button>
            )
          })}
        </div>
      ) : null}

      <div className="divide-y divide-border/50">
        {group.items.map((item) => {
          const dueState = getDueState(item.dueAt, now)
          const dueLabel = getDueLabel(item.dueAt, now)
          const waitLabel = getWaitLabel(item.createdAt, now)
          const showLongWait = isLongWaiting(item.createdAt, now)
          const primaryAction = KITCHEN_PRIMARY_ACTIONS[item.status]
          const PrimaryIcon = primaryAction?.icon
          const canReject = item.status === 'PENDING' || item.status === 'ACCEPTED'
          const isPending = pendingItemId === item.id
          const isActionDisabled = isPending || isBusy

          return (
            <div
              key={item.id}
              className={cn(
                'flex flex-col gap-2.5 py-3 pr-4 pl-7 sm:flex-row sm:items-start sm:justify-between sm:pl-8',
                isPending && 'bg-primary/5',
                selectedItemIds.has(item.id) && 'bg-primary/20',
              )}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <Checkbox
                  checked={selectedItemIds.has(item.id)}
                  disabled={isBusy}
                  onCheckedChange={(checked) => onToggleItems([item.id], checked === true)}
                  aria-label={`Chọn ${item.nameSnapshot} của ${contextLabel}`}
                  className="mt-1 size-5"
                />
                <span className="mt-0.5 inline-flex min-w-9 shrink-0 items-center justify-center rounded-md bg-foreground px-2 py-0.5 text-sm font-bold text-background tabular-nums">
                  ×{item.quantity}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h4 className="text-base leading-snug font-semibold wrap-anywhere text-foreground">
                      {item.nameSnapshot}
                    </h4>
                    <OrderStatusBadge status={item.status} />
                    {item.isRushed ? <Badge variant="danger">Gấp</Badge> : null}
                    {showLongWait && dueState === 'normal' ? (
                      <Badge variant="warning" className="font-medium">
                        Chờ lâu
                      </Badge>
                    ) : null}
                  </div>
                  {item.options.length > 0 ? (
                    <p className="text-base leading-snug font-medium wrap-anywhere text-primary-ink">
                      {item.options.map((option) => option.optionNameSnapshot).join(', ')}
                    </p>
                  ) : null}
                  {item.note ? (
                    <p className="text-base leading-relaxed font-medium wrap-anywhere text-primary-ink">
                      Ghi chú: {item.note}
                    </p>
                  ) : null}
                  <details className="text-xs text-muted-foreground tabular-nums">
                    <summary
                      className={cn(
                        'cursor-pointer py-1',
                        group.items.length > 1 && dueState === 'late' && 'font-medium text-status-danger',
                        group.items.length > 1 && dueState === 'soon' && 'font-medium text-status-warning',
                      )}
                    >
                      {group.items.length > 1 ? dueLabel : waitLabel}
                    </summary>
                    Gửi {formatDateTimeToTimeString(item.createdAt)} · Dự kiến {item.prepMinutes} phút
                    {group.items.length > 1 && ` · ${waitLabel}`}
                  </details>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                {primaryAction && PrimaryIcon ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isActionDisabled}
                    onClick={() => onAdvance(item)}
                    className="h-11 min-w-32 justify-center gap-1.5"
                  >
                    {isPending ? (
                      <CircleNotchIcon className="size-4 animate-spin" />
                    ) : (
                      <PrimaryIcon className="size-4" />
                    )}
                    {primaryAction.label}
                  </Button>
                ) : null}
                {canReject ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-lg"
                        disabled={isActionDisabled}
                        aria-label={`Thao tác ${item.nameSnapshot} của ${contextLabel}`}
                      >
                        <DotsThreeVerticalIcon className="size-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem
                        variant="destructive"
                        className="min-h-11 gap-2"
                        onSelect={() => onReject(item)}
                      >
                        <XCircleIcon className="size-4" />
                        Từ chối món
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </article>
  )
}
