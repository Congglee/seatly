import OrderGroupSection, {
  type OrderBoardTab,
  type OrderGroupBatch,
} from '@/app/manage/orders/_components/order-group-section'
import SubmitButton from '@/components/submit-button'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useSessionTabManagement } from '@/hooks/use-session-tab-management'
import { getGuestDisplayLabel, LIVE_ORDER_ITEM_STATUSES } from '@/lib/utils/order'
import { useStaffSessionQuery } from '@/queries/use-tables'
import type { BillTabSummaryType, StaffTabOrderBatchType, TabOrderItemType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { useId, type FormEvent } from 'react'

interface OrderTableBoardProps {
  sessionId: string
  sessionBatches: StaffTabOrderBatchType[]
  mode: 'active' | 'history'
  selectedItemIds: ReadonlySet<string>
  pendingItemId: string | null
  bulkPending: boolean
  onToggleItems: (itemIds: string[], checked: boolean) => void
  onServeItem: (item: TabOrderItemType) => void
  onServeItems: (items: TabOrderItemType[]) => void
  onCancelItem: (item: TabOrderItemType, contextLabel: string) => void
  onMoveItem: (batch: StaffTabOrderBatchType, item: TabOrderItemType) => void
  onMoveBatch: (batch: StaffTabOrderBatchType, tab: OrderBoardTab) => void
  onViewDetails: (item: TabOrderItemType) => void
  onCheckout?: (tabId: string) => void
}

const toBoardTab = (tab: BillTabSummaryType): OrderBoardTab => ({
  id: tab.id,
  number: tab.number,
  label: tab.label,
  status: tab.status,
  settlementStatus: tab.settlementStatus,
  orderingPaused: tab.orderingPaused,
  unpaidItemCount: tab.unpaidItemCount,
})

export default function OrderTableBoard({
  sessionId,
  sessionBatches,
  mode,
  selectedItemIds,
  pendingItemId,
  bulkPending,
  onToggleItems,
  onServeItem,
  onServeItems,
  onCancelItem,
  onMoveItem,
  onMoveBatch,
  onViewDetails,
  onCheckout,
}: OrderTableBoardProps) {
  const isHistory = mode === 'history'
  const addInputId = `${useId()}-new-tab-label`
  const session = sessionBatches[0]?.session
  const sessionQuery = useStaffSessionQuery(isHistory ? null : sessionId)

  const derivedTabs = new Map<string, OrderBoardTab>()
  for (const batch of sessionBatches) {
    for (const item of batch.orderItems) {
      if (isHistory || item.tab.status === 'OPEN') {
        if (!derivedTabs.has(item.tabId)) {
          derivedTabs.set(item.tabId, {
            ...item.tab,
            settlementStatus: 'UNCONFIRMED',
            orderingPaused: false,
            unpaidItemCount: 0,
          })
        }
      }
    }
  }

  const tabsById = new Map<string, OrderBoardTab>()
  if (!isHistory) {
    for (const tab of sessionQuery.data?.tabs ?? []) {
      if (tab.status === 'OPEN') {
        tabsById.set(tab.id, toBoardTab(tab))
      }
    }
  }
  for (const [tabId, tab] of derivedTabs) {
    if (!tabsById.has(tabId)) {
      tabsById.set(tabId, tab)
    }
  }
  const tabs = Array.from(tabsById.values()).sort(
    (left, right) => left.number - right.number || left.label.localeCompare(right.label, 'vi'),
  )
  const maxTabNumber = tabs.reduce((max, tab) => Math.max(max, tab.number), 0)
  const {
    adding,
    newLabel,
    setNewLabel,
    editingTabId,
    editLabel,
    setEditLabel,
    formError,
    isBusy,
    createPending,
    renamePending,
    openAddForm,
    closeAddForm,
    handleCreate,
    startRename,
    closeRenameForm,
    handleRename,
  } = useSessionTabManagement({ sessionId })

  if (!session) return null

  const guestLabel = getGuestDisplayLabel(session.tableName, session.guestDisplayName)
  const isOpenSession = session.status === 'OPEN'
  const canManage = !isHistory && isOpenSession
  const activeItemCount = sessionBatches.reduce(
    (total, batch) =>
      total +
      batch.orderItems.filter((item) => item.tab.status === 'OPEN' && LIVE_ORDER_ITEM_STATUSES.includes(item.status))
        .length,
    0,
  )
  const totalItemCount = sessionBatches.reduce((total, batch) => total + batch.orderItems.length, 0)

  const groups = tabs.map((tab) => {
    const batches: OrderGroupBatch[] = sessionBatches
      .map((batch) => ({
        batch,
        items: batch.orderItems.filter((item) => item.tabId === tab.id && (isHistory || item.tab.status === 'OPEN')),
      }))
      .filter(({ items }) => items.length > 0)

    return { tab, batches }
  })

  const handleAddSubmit = (event: FormEvent<HTMLFormElement>) => {
    void handleCreate(event)
  }

  return (
    <Card className="overflow-hidden shadow-none">
      <div className="flex flex-col gap-3 border-b border-border/60 bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 className="text-lg leading-tight font-semibold wrap-anywhere tabular-nums">{session.tableName}</h2>
          {guestLabel ? <span className="truncate text-sm font-medium text-foreground">{guestLabel}</span> : null}
          <span className="text-xs text-muted-foreground tabular-nums">
            {isHistory
              ? `Phiên đã đóng · ${totalItemCount} món`
              : `${tabs.length} nhóm đang mở · ${activeItemCount} món`}
          </span>
        </div>

        {canManage ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 shrink-0 gap-1.5"
            disabled={isBusy || adding}
            aria-label={`Thêm nhóm cho ${session.tableName}`}
            onClick={openAddForm}
          >
            <PlusIcon className="size-4" />
            Thêm nhóm
          </Button>
        ) : null}
      </div>

      {adding && canManage ? (
        <form onSubmit={handleAddSubmit} className="space-y-2 border-b border-border/60 bg-muted/10 px-4 py-3">
          <label htmlFor={addInputId} className="text-xs font-medium text-muted-foreground">
            Tên nhóm mới (tuỳ chọn)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={addInputId}
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              placeholder={`Mặc định: Nhóm ${maxTabNumber + 1}`}
              maxLength={50}
              disabled={createPending}
              autoFocus
              className="h-11"
            />
            <div className="flex shrink-0 gap-2">
              <SubmitButton className="h-11" isLoading={createPending} disabled={isBusy}>
                Tạo nhóm
              </SubmitButton>
              <Button type="button" variant="outline" className="h-11" disabled={createPending} onClick={closeAddForm}>
                Huỷ
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {!isHistory && sessionQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-2.5 text-xs text-destructive"
        >
          <span className="flex items-start gap-2">
            Không thể tải đầy đủ nhóm thanh toán. {tabs.length > 0 ? 'Danh sách món vẫn có thể sử dụng.' : ''}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 shrink-0 gap-1.5"
            disabled={sessionQuery.isFetching}
            onClick={() => void sessionQuery.refetch()}
          >
            <ArrowsClockwiseIcon className={sessionQuery.isFetching ? 'size-4 animate-spin' : 'size-4'} />
            Thử lại
          </Button>
        </div>
      ) : null}

      {groups.length > 0 ? (
        <div className="divide-y divide-border/60">
          {groups.map(({ tab, batches }) => (
            <OrderGroupSection
              key={tab.id}
              session={session}
              tab={tab}
              batches={batches}
              mode={mode}
              selectedItemIds={selectedItemIds}
              pendingItemId={pendingItemId}
              bulkPending={bulkPending}
              editing={editingTabId === tab.id}
              editLabel={editLabel}
              renamePending={renamePending}
              isTabBusy={isBusy}
              formError={editingTabId === tab.id ? formError : null}
              onEditLabelChange={setEditLabel}
              onStartRename={() => startRename(tab)}
              onCancelRename={closeRenameForm}
              onSubmitRename={(event) => void handleRename(event)}
              onToggleItems={onToggleItems}
              onServeItem={onServeItem}
              onServeItems={onServeItems}
              onCancelItem={onCancelItem}
              onMoveItem={onMoveItem}
              onMoveBatch={onMoveBatch}
              onViewDetails={onViewDetails}
              onCheckout={canManage ? onCheckout : undefined}
            />
          ))}
        </div>
      ) : (
        <p className="px-4 py-3 text-xs text-muted-foreground">Chưa có nhóm nào đang mở.</p>
      )}
    </Card>
  )
}
