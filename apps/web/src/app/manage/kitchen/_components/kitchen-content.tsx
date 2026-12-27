import KitchenBusyAlert from '@/app/manage/kitchen/_components/kitchen-busy-alert'
import KitchenConnectionAlert from '@/app/manage/kitchen/_components/kitchen-connection-alert'
import KitchenErrorState from '@/app/manage/kitchen/_components/kitchen-error-state'
import KitchenHistorySection from '@/app/manage/kitchen/_components/kitchen-history-section'
import KitchenPerformanceCard from '@/app/manage/kitchen/_components/kitchen-performance-card'
import KitchenPrepGroups from '@/app/manage/kitchen/_components/kitchen-prep-groups'
import KitchenQueueSection from '@/app/manage/kitchen/_components/kitchen-queue-section'
import KitchenQueueSkeleton from '@/app/manage/kitchen/_components/kitchen-queue-skeleton'
import KitchenReadySection from '@/app/manage/kitchen/_components/kitchen-ready-section'
import KitchenStats, { kitchenFilters, type KitchenFilter } from '@/app/manage/kitchen/_components/kitchen-stats'
import KitchenToolbar from '@/app/manage/kitchen/_components/kitchen-toolbar'
import RejectOrderItemDialog from '@/app/manage/kitchen/_components/reject-order-item-dialog'
import { useNow } from '@/app/manage/kitchen/hooks/use-now'
import { Button } from '@/components/ui/button'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getKitchenDispatchSummary, groupKitchenQueueItems } from '@/lib/utils/kitchen-dispatch'
import { getDueState } from '@/lib/utils/order'
import {
  orderQueryKeys,
  useBulkUpdateKitchenItemStatusMutation,
  useKitchenQueueQuery,
  useKitchenStatsQuery,
  useUpdateKitchenItemStatusMutation,
} from '@/queries/use-orders'
import type { KitchenTabQueueItemType, KitchenUpdateOrderItemStatusBodyType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

type KitchenAdvanceStatus = Exclude<KitchenUpdateOrderItemStatusBodyType['status'], 'REJECTED'>

const BULK_ADVANCE_TOASTS: Record<KitchenAdvanceStatus, string> = {
  ACCEPTED: 'Đã nhận',
  PREPARING: 'Đã bắt đầu',
  READY: 'Đã báo xong',
}

const SELECTED_ACTION_LABELS: Record<'PENDING' | 'ACCEPTED' | 'PREPARING', string> = {
  PENDING: 'Nhận',
  ACCEPTED: 'Bắt đầu',
  PREPARING: 'Báo xong',
}

export default function KitchenContent() {
  const queryClient = useQueryClient()
  const queueQuery = useKitchenQueueQuery()
  const statsQuery = useKitchenStatsQuery()
  const updateMutation = useUpdateKitchenItemStatusMutation()
  const bulkUpdateMutation = useBulkUpdateKitchenItemStatusMutation()
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [pendingBulkKey, setPendingBulkKey] = useState<string | null>(null)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [rejectItem, setRejectItem] = useState<KitchenTabQueueItemType | null>(null)
  const [isSyncing, setIsSyncing] = useState(true)
  const now = useNow()
  const searchParams = useSearchParams()
  const filter = kitchenFilters.find((value) => value === searchParams.get('status')) ?? 'ALL'
  const syncAfterConnect = async () => {
    setIsSyncing(true)

    try {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: orderQueryKeys.kitchenQueue }),
        queryClient.cancelQueries({ queryKey: orderQueryKeys.kitchenStats }),
      ])
      await Promise.all([queueQuery.refetch(), statsQuery.refetch()])
    } finally {
      setIsSyncing(false)
    }
  }
  const { status: realtimeStatus } = useOrderRealtime({
    mode: 'kitchen',
    onEvent: (event) => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenStats })

      if (event.type === 'batch.created') {
        toast.info('Có đợt món mới vừa gửi tới bếp')
      }
    },
    onConnect: () => {
      void syncAfterConnect()
    },
    onTerminalTokenError: (error) => {
      toast.error(getApiErrorMessage(error))
      void queueQuery.refetch()
      void statsQuery.refetch()
    },
  })
  const actionsLocked = realtimeStatus !== 'connected' || isSyncing || queueQuery.isError

  const queue = queueQuery.data
  const activeItems = useMemo(() => queue?.active ?? [], [queue?.active])
  const readyItems = queue?.ready ?? []
  const recentlyDone = queue?.recentlyDone ?? []
  const visibleItems = useMemo(
    () =>
      filter === 'ALL'
        ? activeItems
        : activeItems.filter((item) =>
            filter === 'ATTENTION' ? getDueState(item.dueAt, now) !== 'normal' : item.status === filter,
          ),
    [activeItems, filter, now],
  )
  const selectedItems = useMemo(
    () => visibleItems.filter((item) => selectedItemIds.has(item.id)),
    [visibleItems, selectedItemIds],
  )
  const selectionBusy = pendingItemId !== null || pendingBulkKey !== null || actionsLocked

  useEffect(() => {
    setSelectedItemIds((previous) => {
      const activeIds = new Set(visibleItems.map((item) => item.id))
      let changed = false
      const next = new Set<string>()

      for (const id of previous) {
        if (activeIds.has(id)) {
          next.add(id)
        } else {
          changed = true
        }
      }

      return changed ? next : previous
    })
  }, [visibleItems])
  const pendingCount = activeItems.filter((item) => item.status === 'PENDING').length
  const acceptedCount = activeItems.filter((item) => item.status === 'ACCEPTED').length
  const inProgressCount = activeItems.filter((item) => item.status === 'PREPARING').length
  const attentionCount = activeItems.filter((item) => getDueState(item.dueAt, now) !== 'normal').length
  const lateCount = activeItems.filter((item) => getDueState(item.dueAt, now) === 'late').length
  const dispatchSummary = getKitchenDispatchSummary(activeItems, now)
  const prepGroups = groupKitchenQueueItems(visibleItems).filter((group) => group.lineCount > 1)
  const emptyFilter = filter !== 'ALL' && (filter === 'READY' ? readyItems.length === 0 : visibleItems.length === 0)
  const changeFilter = (next: KitchenFilter) => {
    if (filter === next) return
    clearSelection()
    const url = new URL(window.location.href)
    if (next === 'ALL') url.searchParams.delete('status')
    else url.searchParams.set('status', next)
    window.history.replaceState(null, '', url)
  }

  const handleAdvance = async (item: KitchenTabQueueItemType) => {
    const action = KITCHEN_PRIMARY_ACTIONS[item.status]

    if (!action || pendingItemId || pendingBulkKey || actionsLocked) return

    setPendingItemId(item.id)

    try {
      await updateMutation.mutateAsync({
        itemId: item.id,
        body: {
          status: action.nextStatus,
        },
      })
      toast.success(action.successMessage)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void queueQuery.refetch()
    } finally {
      setPendingItemId(null)
    }
  }

  const clearSelection = () => {
    setSelectedItemIds((previous) => (previous.size === 0 ? previous : new Set()))
  }

  const removeSelectedIds = (ids: string[]) => {
    if (ids.length === 0) return

    setSelectedItemIds((previous) => {
      const next = new Set(previous)
      let changed = false

      for (const id of ids) {
        if (next.delete(id)) changed = true
      }

      return changed ? next : previous
    })
  }

  const toggleItems = (ids: string[], checked: boolean) => {
    if (ids.length === 0) return

    setSelectedItemIds((previous) => {
      const next = new Set(previous)

      for (const id of ids) {
        if (checked) {
          next.add(id)
        } else {
          next.delete(id)
        }
      }

      return next
    })
  }

  const handleBulkAdvance = async (
    items: KitchenTabQueueItemType[],
    nextStatus: KitchenAdvanceStatus,
    source: 'group' | 'selection' = 'group',
  ) => {
    if (items.length === 0 || pendingItemId || pendingBulkKey || actionsLocked) return

    const groupKey =
      source === 'selection' ? `selection:${nextStatus}` : `${items[0].session.id}:${items[0].tabId}:${nextStatus}`

    setPendingBulkKey(groupKey)

    try {
      const result = await bulkUpdateMutation.mutateAsync({
        itemIds: items.map((item) => item.id),
        body: { status: nextStatus },
      })

      if (result.updatedIds.length > 0) {
        removeSelectedIds(result.updatedIds)
        const action = KITCHEN_PRIMARY_ACTIONS[items[0].status]
        toast.success(
          result.updatedIds.length === 1
            ? (action?.successMessage ?? 'Đã cập nhật món')
            : `${BULK_ADVANCE_TOASTS[nextStatus]} ${result.updatedIds.length} món`,
        )
      }

      if (result.failed.length > 0) {
        toast.error(`Không thể cập nhật ${result.failed.length} món: ${getApiErrorMessage(result.failed[0].error)}`)
        void queueQuery.refetch()
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void queueQuery.refetch()
    } finally {
      setPendingBulkKey(null)
    }
  }

  const handleRejectSubmit = async (note: string) => {
    if (!rejectItem) return

    if (actionsLocked || pendingBulkKey) {
      throw new Error('Realtime connection is not ready')
    }

    setPendingItemId(rejectItem.id)

    try {
      await updateMutation.mutateAsync({
        itemId: rejectItem.id,
        body: {
          status: 'REJECTED',
          note,
        },
      })
      toast.success('Đã từ chối món')
    } catch (error) {
      void queueQuery.refetch()
      throw error
    } finally {
      setPendingItemId(null)
    }
  }

  return (
    <div className={selectedItems.length > 0 ? 'mt-4 space-y-4 pb-24' : 'mt-4 space-y-4'}>
      <div className="flex flex-col-reverse gap-2 xl:flex-row xl:items-center xl:justify-between">
        {!queueQuery.isError && (
          <KitchenStats
            filter={filter}
            onFilter={changeFilter}
            pendingCount={pendingCount}
            acceptedCount={acceptedCount}
            inProgressCount={inProgressCount}
            readyCount={readyItems.length}
            attentionCount={attentionCount}
            isLoading={queueQuery.isLoading}
          />
        )}
        <KitchenToolbar
          realtimeStatus={realtimeStatus}
          isFetching={queueQuery.isFetching || statsQuery.isFetching}
          onRefresh={() => {
            void queueQuery.refetch()
            void statsQuery.refetch()
          }}
        />
      </div>

      {realtimeStatus === 'disconnected' ? <KitchenConnectionAlert /> : null}

      {dispatchSummary.isBusy && filter === 'ALL' && !queueQuery.isError ? (
        <KitchenBusyAlert
          lateCount={lateCount}
          activeQuantity={dispatchSummary.activeQuantity}
          longestWaitMinutes={dispatchSummary.longestWaitMinutes}
        />
      ) : null}

      {queueQuery.isLoading ? (
        <KitchenQueueSkeleton />
      ) : queueQuery.isError ? (
        <KitchenErrorState message={getApiErrorMessage(queueQuery.error)} onRetry={() => void queueQuery.refetch()} />
      ) : (
        <>
          {emptyFilter ? (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              Không có món phù hợp với bộ lọc.
              <Button type="button" variant="outline" className="h-11" onClick={() => changeFilter('ALL')}>
                Xem tất cả
              </Button>
            </div>
          ) : (
            filter !== 'READY' && (
              <KitchenQueueSection
                items={visibleItems}
                now={now}
                selectedItemIds={selectedItemIds}
                pendingItemId={pendingItemId}
                pendingBulkKey={pendingBulkKey}
                actionsDisabled={actionsLocked}
                onToggleItems={toggleItems}
                onAdvance={(item) => void handleAdvance(item)}
                onBulkAdvance={(items, nextStatus) => void handleBulkAdvance(items, nextStatus)}
                onReject={setRejectItem}
              />
            )
          )}
          {(filter === 'ALL' || filter === 'READY') && readyItems.length > 0 ? (
            <KitchenReadySection items={readyItems} />
          ) : null}
          <KitchenPrepGroups groups={prepGroups} />
          {filter === 'ALL' && recentlyDone.length > 0 ? <KitchenHistorySection items={recentlyDone} /> : null}
        </>
      )}

      <KitchenPerformanceCard
        stats={statsQuery.data}
        isLoading={statsQuery.isLoading}
        isError={statsQuery.isError}
        onRetry={() => void statsQuery.refetch()}
      />

      {selectedItems.length > 0 ? (
        <div
          role="region"
          aria-label="Thao tác món đã chọn"
          className="fixed bottom-4 left-1/2 z-30 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 flex-wrap items-center gap-2 rounded-lg border bg-popover p-2.5 shadow-lg"
        >
          <span className="mr-auto px-1 text-sm font-medium tabular-nums">Đã chọn {selectedItems.length} món</span>
          {(['PENDING', 'ACCEPTED', 'PREPARING'] as const).map((status) => {
            const items = selectedItems.filter((item) => item.status === status)
            const action = KITCHEN_PRIMARY_ACTIONS[status]

            if (items.length === 0 || !action) return null

            const ActionIcon = action.icon
            const isActionPending = pendingBulkKey === `selection:${action.nextStatus}`

            return (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={status === 'PREPARING' ? 'default' : 'outline'}
                className="h-11 gap-1.5"
                disabled={selectionBusy}
                onClick={() => void handleBulkAdvance(items, action.nextStatus, 'selection')}
              >
                {isActionPending ? (
                  <CircleNotchIcon className="size-4 animate-spin" />
                ) : (
                  <ActionIcon className="size-4" />
                )}
                {SELECTED_ACTION_LABELS[status]} ({items.length})
              </Button>
            )
          })}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11"
            disabled={selectionBusy}
            onClick={clearSelection}
          >
            Bỏ chọn
          </Button>
        </div>
      ) : null}

      <RejectOrderItemDialog
        open={rejectItem !== null}
        onOpenChange={(open) => {
          if (!open) setRejectItem(null)
        }}
        item={rejectItem}
        disabled={actionsLocked || pendingBulkKey !== null}
        onSubmit={handleRejectSubmit}
      />
    </div>
  )
}
