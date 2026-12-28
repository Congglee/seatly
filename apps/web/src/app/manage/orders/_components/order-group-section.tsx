import OrderItemRow from '@/app/manage/orders/_components/order-item-row'
import TabStatusBadge from '@/app/manage/_components/tab-status-badge'
import SubmitButton from '@/components/submit-button'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { getTableTabLabel, LIVE_ORDER_ITEM_STATUSES } from '@/lib/utils/order'
import type { BillTabSummaryType, OrderItemStatus, StaffTabOrderBatchType, TabOrderItemType } from '@seatly/shared'
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { BowlSteamIcon } from '@phosphor-icons/react/dist/csr/BowlSteam'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { useState, type FormEvent } from 'react'

export interface OrderBoardTab {
  id: string
  number: number
  label: string
  status: BillTabSummaryType['status']
  settlementStatus: BillTabSummaryType['settlementStatus']
  orderingPaused: boolean
  unpaidItemCount: number
}

export interface OrderGroupBatch {
  batch: StaffTabOrderBatchType
  items: TabOrderItemType[]
}

interface OrderGroupSectionProps {
  session: StaffTabOrderBatchType['session']
  tab: OrderBoardTab
  batches: OrderGroupBatch[]
  mode: 'active' | 'history'
  filtered: boolean
  collapsed: boolean
  onToggleCollapsed?: (id: string) => void
  selectedItemIds: ReadonlySet<string>
  pendingItemId: string | null
  bulkPending: boolean
  editing: boolean
  editLabel: string
  renamePending: boolean
  isTabBusy: boolean
  formError: string | null
  onEditLabelChange: (value: string) => void
  onStartRename: () => void
  onCancelRename: () => void
  onSubmitRename: (event: FormEvent<HTMLFormElement>) => void
  onToggleItems: (itemIds: string[], checked: boolean) => void
  onServeItem: (item: TabOrderItemType) => void
  onServeItems: (items: TabOrderItemType[]) => void
  onCancelItem: (item: TabOrderItemType, contextLabel: string) => void
  onMoveItem: (batch: StaffTabOrderBatchType, item: TabOrderItemType) => void
  onMoveBatch: (batch: StaffTabOrderBatchType, sourceTab: OrderBoardTab) => void
  onViewDetails: (item: TabOrderItemType) => void
  onCheckout?: (tabId: string) => void
}

const CLOSED_ITEM_STATUSES: OrderItemStatus[] = ['CANCELLED', 'REJECTED']

export default function OrderGroupSection({
  session,
  tab,
  batches,
  mode,
  filtered,
  collapsed,
  onToggleCollapsed,
  selectedItemIds,
  pendingItemId,
  bulkPending,
  editing,
  editLabel,
  renamePending,
  isTabBusy,
  formError,
  onEditLabelChange,
  onStartRename,
  onCancelRename,
  onSubmitRename,
  onToggleItems,
  onServeItem,
  onServeItems,
  onCancelItem,
  onMoveItem,
  onMoveBatch,
  onViewDetails,
  onCheckout,
}: OrderGroupSectionProps) {
  const [showHandled, setShowHandled] = useState(false)
  const isHistory = mode === 'history'
  const contextLabel = getTableTabLabel(session.tableName, tab.label)
  const isTabOpen = session.status === 'OPEN' && tab.status === 'OPEN'
  const actionsDisabled = pendingItemId !== null || bulkPending

  const activeEntries = batches.flatMap(({ batch, items }) =>
    items.filter((item) => LIVE_ORDER_ITEM_STATUSES.includes(item.status)).map((item) => ({ batch, item })),
  )
  const handledEntries = batches.flatMap(({ batch, items }) =>
    items.filter((item) => !LIVE_ORDER_ITEM_STATUSES.includes(item.status)).map((item) => ({ batch, item })),
  )
  const selectableItems = isTabOpen
    ? activeEntries.filter(({ item }) => item.tab.status === 'OPEN').map(({ item }) => item)
    : []
  const selectedCount = selectableItems.filter((item) => selectedItemIds.has(item.id)).length
  const allSelected = selectableItems.length > 0 && selectedCount === selectableItems.length
  const someSelected = selectedCount > 0 && !allSelected
  const readyItems = activeEntries
    .filter(({ item }) => item.tab.status === 'OPEN' && item.status === 'READY')
    .map(({ item }) => item)
  const totalDisplayItems = batches.reduce((total, { items }) => total + items.length, 0)

  const renderItemRow = ({
    batch,
    item,
    allowActions,
  }: {
    batch: StaffTabOrderBatchType
    item: TabOrderItemType
    allowActions: boolean
  }) => (
    <OrderItemRow
      key={item.id}
      batch={batch}
      item={item}
      mode={mode}
      contextLabel={contextLabel}
      selected={selectedItemIds.has(item.id)}
      pending={pendingItemId === item.id}
      actionsDisabled={allowActions ? actionsDisabled : true}
      onToggleSelected={(checked) => onToggleItems([item.id], checked)}
      onServe={() => onServeItem(item)}
      onCancel={() => onCancelItem(item, contextLabel)}
      onMove={() => onMoveItem(batch, item)}
      onViewDetails={() => onViewDetails(item)}
    />
  )

  return (
    <section className="min-w-0">
      {editing && !isHistory ? (
        <div className="space-y-1.5 bg-muted/10 px-4 py-3">
          <form onSubmit={onSubmitRename} className="flex flex-wrap items-center gap-2">
            <Input
              value={editLabel}
              onChange={(event) => onEditLabelChange(event.target.value)}
              aria-label={`Đổi tên nhóm ${tab.label}`}
              placeholder="Tên nhóm"
              maxLength={50}
              disabled={renamePending}
              autoFocus
              className="h-11 max-w-xs"
            />
            <SubmitButton className="h-11" isLoading={renamePending} disabled={isTabBusy}>
              Lưu tên
            </SubmitButton>
            <Button type="button" variant="outline" className="h-11" disabled={renamePending} onClick={onCancelRename}>
              Huỷ
            </Button>
          </form>
          {formError ? (
            <p className="text-xs font-medium text-destructive" role="alert">
              {formError}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 bg-muted/10 px-4 py-1.5 sm:py-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isHistory && selectableItems.length > 1 ? (
              <Checkbox
                checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                disabled={actionsDisabled}
                onCheckedChange={(checked) =>
                  onToggleItems(
                    selectableItems.map((item) => item.id),
                    checked === true,
                  )
                }
                aria-label={`Chọn tất cả món trong ${contextLabel}`}
                className="size-5"
              />
            ) : null}
            <div className="flex min-w-32 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold wrap-anywhere text-foreground">
                {onToggleCollapsed && totalDisplayItems > 0 ? (
                  <button
                    type="button"
                    className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring"
                    aria-expanded={!collapsed}
                    aria-label={contextLabel}
                    onClick={() => onToggleCollapsed(tab.id)}
                  >
                    <CaretDownIcon className={collapsed ? 'size-3.5 shrink-0 -rotate-90' : 'size-3.5 shrink-0'} />
                    {tab.label}
                  </button>
                ) : (
                  tab.label
                )}
              </h3>
              {!isHistory ? <TabStatusBadge tab={tab} /> : null}
              <span className="text-xs text-muted-foreground tabular-nums">
                {collapsed && readyItems.length > 0 ? (
                  <span className="font-semibold text-status-success">{readyItems.length} chờ giao</span>
                ) : isHistory ? (
                  `${totalDisplayItems} món`
                ) : tab.unpaidItemCount > 0 ? (
                  `${tab.unpaidItemCount} món chưa thanh toán`
                ) : (
                  'Chưa có món'
                )}
              </span>
              {collapsed && selectedCount > 0 && (
                <span className="text-xs font-semibold text-primary-ink">{selectedCount} đã chọn</span>
              )}
            </div>

            {!isHistory ? (
              <div className="ml-auto flex flex-wrap items-center gap-1.5 max-sm:gap-0">
                {!collapsed && readyItems.length > 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-11 gap-1.5"
                    disabled={actionsDisabled || !isTabOpen}
                    aria-label={`Xác nhận đã giao tất cả món xong của ${contextLabel}`}
                    onClick={() => onServeItems(readyItems)}
                  >
                    {bulkPending ? (
                      <CircleNotchIcon className="size-4 animate-spin" />
                    ) : (
                      <BowlSteamIcon className="size-4" />
                    )}
                    Giao xong ({readyItems.length})
                  </Button>
                ) : null}
                {onCheckout && isTabOpen ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-11 gap-1.5"
                    aria-label={`Thanh toán ${contextLabel}`}
                    onClick={() => onCheckout(tab.id)}
                  >
                    <ReceiptIcon className="size-4" />
                    Thanh toán
                  </Button>
                ) : null}
                {isTabOpen ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    disabled={isTabBusy}
                    aria-label={`Đổi tên nhóm ${tab.label} của ${session.tableName}`}
                    title="Đổi tên nhóm"
                    onClick={onStartRename}
                  >
                    <PencilSimpleIcon className="size-4" />
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {collapsed ? null : isHistory ? (
        batches.map(({ batch, items }) => (
          <div key={batch.id} className="border-t border-border/50">
            <div className="py-1.5 pr-4 pl-7 text-xs text-muted-foreground tabular-nums sm:pl-8">
              Đợt {formatDateTimeToTimeString(batch.createdAt)} · {batch.createdByName ?? 'Khách'}
            </div>
            <div className="divide-y divide-border/50">
              {items.map((item) =>
                renderItemRow({
                  batch,
                  item,
                  allowActions: false,
                }),
              )}
            </div>
          </div>
        ))
      ) : (
        <>
          {batches
            .map(({ batch, items }) => ({
              batch,
              liveItems: items
                .filter((item) => LIVE_ORDER_ITEM_STATUSES.includes(item.status))
                .sort((a, b) => Number(b.status === 'READY') - Number(a.status === 'READY')),
            }))
            .sort((a, b) => Number(b.liveItems[0]?.status === 'READY') - Number(a.liveItems[0]?.status === 'READY'))
            .map(({ batch, liveItems }) => {
              if (liveItems.length === 0) return null

              const movableBatchItems = batch.orderItems.filter((item) => !CLOSED_ITEM_STATUSES.includes(item.status))
              const canMoveBatch =
                !isHistory &&
                isTabOpen &&
                movableBatchItems.length > 0 &&
                movableBatchItems.every((item) => item.tabId === tab.id)
              const showBatchHeader = liveItems.length > 1 && canMoveBatch

              return (
                <div key={batch.id} className="border-t border-border/50">
                  {showBatchHeader ? (
                    <div className="flex min-h-11 items-center justify-between gap-2 pr-4 pl-7 text-xs text-muted-foreground sm:pl-8">
                      <span className="tabular-nums">
                        Đợt {formatDateTimeToTimeString(batch.createdAt)} · {batch.createdByName ?? 'Khách'}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-11 gap-1.5 px-2 text-xs font-medium"
                        disabled={actionsDisabled}
                        aria-label={`Chuyển cả đợt món của ${contextLabel} sang nhóm khác`}
                        onClick={() => onMoveBatch(batch, tab)}
                      >
                        <ArrowsLeftRightIcon className="size-3.5" />
                        Chuyển cả đợt
                      </Button>
                    </div>
                  ) : null}
                  <div className="divide-y divide-border/50">
                    {liveItems.map((item) =>
                      renderItemRow({
                        batch,
                        item,
                        allowActions: true,
                      }),
                    )}
                  </div>
                </div>
              )
            })}

          {handledEntries.length > 0 ? (
            !filtered ? (
              <Collapsible open={showHandled} onOpenChange={setShowHandled} className="border-t border-border/50">
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-full justify-between rounded-none px-4 text-xs font-medium text-muted-foreground"
                  >
                    Đã xử lý ({handledEntries.length})
                    <CaretDownIcon
                      className={showHandled ? 'size-4 rotate-180 transition-transform' : 'size-4 transition-transform'}
                    />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="divide-y divide-border/50 border-t border-border/50">
                    {handledEntries.map(({ batch, item }) =>
                      renderItemRow({
                        batch,
                        item,
                        allowActions: isTabOpen,
                      }),
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            ) : (
              <div className="divide-y divide-border/50 border-t border-border/50">
                {handledEntries.map(({ batch, item }) =>
                  renderItemRow({
                    batch,
                    item,
                    allowActions: isTabOpen,
                  }),
                )}
              </div>
            )
          ) : null}
        </>
      )}
    </section>
  )
}
