import KitchenConnectionAlert from '@/app/manage/kitchen/_components/kitchen-connection-alert'
import KitchenErrorState from '@/app/manage/kitchen/_components/kitchen-error-state'
import KitchenHistorySection from '@/app/manage/kitchen/_components/kitchen-history-section'
import KitchenQueueSection from '@/app/manage/kitchen/_components/kitchen-queue-section'
import KitchenQueueSkeleton from '@/app/manage/kitchen/_components/kitchen-queue-skeleton'
import KitchenReadySection from '@/app/manage/kitchen/_components/kitchen-ready-section'
import KitchenStats from '@/app/manage/kitchen/_components/kitchen-stats'
import KitchenToolbar from '@/app/manage/kitchen/_components/kitchen-toolbar'
import RejectOrderItemDialog from '@/app/manage/kitchen/_components/reject-order-item-dialog'
import { KITCHEN_PRIMARY_ACTIONS } from '@/constants/order-item-status'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getDueState } from '@/lib/utils/order'
import { orderQueryKeys, useKitchenQueueQuery, useUpdateKitchenItemStatusMutation } from '@/queries/use-orders'
import type { KitchenQueueItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

export default function KitchenContent() {
  const queryClient = useQueryClient()
  const queueQuery = useKitchenQueueQuery()
  const updateMutation = useUpdateKitchenItemStatusMutation()
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [rejectItem, setRejectItem] = useState<KitchenQueueItemType | null>(null)
  const { status: realtimeStatus } = useOrderRealtime({
    mode: 'kitchen',
    onEvent: (event) => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })

      if (event.type === 'batch.created') {
        toast.info('Có đợt món mới vừa gửi tới bếp')
      }
    },
    onReconnect: () => {
      void queueQuery.refetch()
    },
  })

  const queue = queueQuery.data
  const activeItems = queue?.active ?? []
  const readyItems = queue?.ready ?? []
  const recentlyDone = queue?.recentlyDone ?? []
  const pendingCount = activeItems.filter((item) => item.status === 'PENDING').length
  const inProgressCount = activeItems.filter((item) => item.status === 'ACCEPTED' || item.status === 'PREPARING').length
  const attentionCount = activeItems.filter((item) => getDueState(item.dueAt) !== 'normal').length

  const handleAdvance = async (item: KitchenQueueItemType) => {
    const action = KITCHEN_PRIMARY_ACTIONS[item.status]

    if (!action || pendingItemId) return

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
    <div className="mt-5 space-y-5">
      <KitchenToolbar
        realtimeStatus={realtimeStatus}
        isFetching={queueQuery.isFetching}
        onRefresh={() => void queueQuery.refetch()}
      />

      {realtimeStatus === 'disconnected' ? <KitchenConnectionAlert /> : null}

      <KitchenStats
        pendingCount={pendingCount}
        inProgressCount={inProgressCount}
        readyCount={readyItems.length}
        attentionCount={attentionCount}
      />

      {queueQuery.isLoading ? (
        <KitchenQueueSkeleton />
      ) : queueQuery.isError ? (
        <KitchenErrorState message={getApiErrorMessage(queueQuery.error)} onRetry={() => void queueQuery.refetch()} />
      ) : (
        <>
          <KitchenQueueSection
            items={activeItems}
            pendingItemId={pendingItemId}
            onAdvance={(item) => void handleAdvance(item)}
            onReject={setRejectItem}
          />
          {readyItems.length > 0 ? <KitchenReadySection items={readyItems} /> : null}
          {recentlyDone.length > 0 ? <KitchenHistorySection items={recentlyDone} /> : null}
        </>
      )}

      <RejectOrderItemDialog
        open={rejectItem !== null}
        onOpenChange={(open) => {
          if (!open) setRejectItem(null)
        }}
        item={rejectItem}
        onSubmit={handleRejectSubmit}
      />
    </div>
  )
}
