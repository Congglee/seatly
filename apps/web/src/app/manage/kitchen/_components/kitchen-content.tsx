import KitchenBusyAlert from '@/app/manage/kitchen/_components/kitchen-busy-alert'
import KitchenConnectionAlert from '@/app/manage/kitchen/_components/kitchen-connection-alert'
import KitchenErrorState from '@/app/manage/kitchen/_components/kitchen-error-state'
import KitchenHistorySection from '@/app/manage/kitchen/_components/kitchen-history-section'
import KitchenPerformanceCard from '@/app/manage/kitchen/_components/kitchen-performance-card'
import KitchenPrepGroups from '@/app/manage/kitchen/_components/kitchen-prep-groups'
import KitchenQueueSection from '@/app/manage/kitchen/_components/kitchen-queue-section'
import KitchenQueueSkeleton from '@/app/manage/kitchen/_components/kitchen-queue-skeleton'
import KitchenReadySection from '@/app/manage/kitchen/_components/kitchen-ready-section'
import KitchenStats from '@/app/manage/kitchen/_components/kitchen-stats'
import KitchenToolbar from '@/app/manage/kitchen/_components/kitchen-toolbar'
import RejectOrderItemDialog from '@/app/manage/kitchen/_components/reject-order-item-dialog'
import { useNow } from '@/app/manage/kitchen/hooks/use-now'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getKitchenDispatchSummary, groupKitchenQueueItems } from '@/lib/utils/kitchen-dispatch'
import { getDueState } from '@/lib/utils/order'
import {
  orderQueryKeys,
  useKitchenQueueQuery,
  useKitchenStatsQuery,
  useUpdateKitchenItemStatusMutation,
} from '@/queries/use-orders'
import type { KitchenQueueItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

export default function KitchenContent() {
  const queryClient = useQueryClient()
  const queueQuery = useKitchenQueueQuery()
  const statsQuery = useKitchenStatsQuery()
  const updateMutation = useUpdateKitchenItemStatusMutation()
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [rejectItem, setRejectItem] = useState<KitchenQueueItemType | null>(null)
  const [isSyncing, setIsSyncing] = useState(true)
  const now = useNow()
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
  const activeItems = queue?.active ?? []
  const readyItems = queue?.ready ?? []
  const recentlyDone = queue?.recentlyDone ?? []
  const pendingCount = activeItems.filter((item) => item.status === 'PENDING').length
  const inProgressCount = activeItems.filter((item) => item.status === 'ACCEPTED' || item.status === 'PREPARING').length
  const attentionCount = activeItems.filter((item) => getDueState(item.dueAt, now) !== 'normal').length
  const dispatchSummary = getKitchenDispatchSummary(activeItems, now)
  const prepGroups = groupKitchenQueueItems(activeItems).filter((group) => group.lineCount > 1)

  const handleAdvance = async (item: KitchenQueueItemType) => {
    const action = KITCHEN_PRIMARY_ACTIONS[item.status]

    if (!action || pendingItemId || actionsLocked) return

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

  const handleRejectSubmit = async (note: string) => {
    if (!rejectItem) return

    if (actionsLocked) {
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
    <div className="mt-4 space-y-4">
      <div className="flex flex-col-reverse gap-2 xl:flex-row xl:items-center xl:justify-between">
        {!queueQuery.isError && (
          <KitchenStats
            pendingCount={pendingCount}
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

      {dispatchSummary.isBusy ? (
        <KitchenBusyAlert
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
          <KitchenQueueSection
            items={activeItems}
            now={now}
            pendingItemId={pendingItemId}
            actionsDisabled={actionsLocked}
            onAdvance={(item) => void handleAdvance(item)}
            onReject={setRejectItem}
          />
          {readyItems.length > 0 ? <KitchenReadySection items={readyItems} /> : null}
          <KitchenPrepGroups groups={prepGroups} />
          {recentlyDone.length > 0 ? <KitchenHistorySection items={recentlyDone} /> : null}
        </>
      )}

      <KitchenPerformanceCard
        stats={statsQuery.data}
        isLoading={statsQuery.isLoading}
        isError={statsQuery.isError}
        onRetry={() => void statsQuery.refetch()}
      />

      <RejectOrderItemDialog
        open={rejectItem !== null}
        onOpenChange={(open) => {
          if (!open) setRejectItem(null)
        }}
        item={rejectItem}
        disabled={actionsLocked}
        onSubmit={handleRejectSubmit}
      />
    </div>
  )
}
