import GuestPaymentQrPanel from '@/app/guest/orders/_components/guest-payment-qr-panel'
import GuestServiceRequestPanel from '@/app/guest/orders/_components/guest-service-request-panel'
import OrdersBatchList from '@/app/guest/orders/_components/orders-batch-list'
import OrdersHeader from '@/app/guest/orders/_components/orders-header'
import OrdersSummaryFooter from '@/app/guest/orders/_components/orders-summary-footer'
import OrdersViewState from '@/app/guest/orders/_components/orders-view-state'
import GuestPaymentSuccess from '@/components/guest-payment-success'
import { useConfirm } from '@/hooks/use-confirm'
import { useGuestSessionOutcome } from '@/hooks/use-guest-session-outcome'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { isMissingGuestTab } from '@/lib/guest/errors'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getGuestOrdersSummary } from '@/lib/utils/order'
import { orderQueryKeys, useCancelGuestOrderItemMutation, useGuestOrdersQuery } from '@/queries/use-orders'
import { guestQueryKeys, useGuestTabQuery } from '@/queries/use-guest'
import { serviceRequestQueryKeys } from '@/queries/use-service-requests'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type { TabOrderItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

export default function OrdersContent() {
  const queryClient = useQueryClient()
  const tabQuery = useGuestTabQuery()
  const ordersQuery = useGuestOrdersQuery()
  const cancelItemMutation = useCancelGuestOrderItemMutation()
  const [cancellingItemId, setCancellingItemId] = useState<string | null>(null)
  const [ConfirmationDialog, confirm] = useConfirm({
    title: 'Huỷ món',
    description: 'Chỉ món đang chờ bếp mới có thể huỷ.',
    confirmLabel: 'Huỷ món',
    variant: 'destructive',
  })
  const tabDetail = tabQuery.data
  const session = tabDetail?.session
  const tab = tabDetail?.tab
  const { paidResult, isResolving, handleRealtimeEvent } = useGuestSessionOutcome({
    tabDetail,
    tabError: tabQuery.error,
  })
  const syncAfterConnect = async () => {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: orderQueryKeys.guestOrders }),
      queryClient.cancelQueries({ queryKey: guestQueryKeys.tab }),
      queryClient.cancelQueries({ queryKey: serviceRequestQueryKeys.guest }),
      queryClient.cancelQueries({ queryKey: paymentQrQueryKeys.guest }),
    ])
    await Promise.all([
      ordersQuery.refetch(),
      tabQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.guest }),
      queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest }),
    ])
  }
  const { status: realtimeStatus } = useOrderRealtime({
    mode: 'guest',
    enabled: Boolean(tabDetail) && !tabQuery.isError && !paidResult,
    onEvent: (event) => {
      if (handleRealtimeEvent(event)) return
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.guestOrders })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.guest })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest })
    },
    onConnect: () => {
      void syncAfterConnect()
    },
    onTerminalTokenError: () => {
      void syncAfterConnect()
    },
  })

  const batches = useMemo(() => ordersQuery.data?.batches ?? [], [ordersQuery.data?.batches])
  const summary = useMemo(() => getGuestOrdersSummary(batches), [batches])
  const isLoading = tabQuery.isLoading || ordersQuery.isLoading
  const isMissingTab =
    (tabQuery.isError && isMissingGuestTab(tabQuery.error)) ||
    (ordersQuery.isError && isMissingGuestTab(ordersQuery.error))
  const hasError = !isLoading && !isMissingTab && (tabQuery.isError || ordersQuery.isError || !session || !tab)
  const errorMessage = hasError ? getApiErrorMessage(tabQuery.error ?? ordersQuery.error) : null

  const refetchAll = () => {
    void tabQuery.refetch()
    void ordersQuery.refetch()
  }

  const handleCancelItem = async (item: TabOrderItemType) => {
    if (cancellingItemId) return

    const optionSummary = item.options.map((option) => option.optionNameSnapshot).join(', ')
    const confirmed = await confirm({
      title: `Huỷ ${item.nameSnapshot}?`,
      description: `×${item.quantity}${optionSummary ? ` · Tuỳ chọn: ${optionSummary}` : ''}`,
      confirmLabel: 'Huỷ món',
      cancelLabel: 'Giữ món',
    })

    if (!confirmed) return

    setCancellingItemId(item.id)

    try {
      await cancelItemMutation.mutateAsync(item.id)
      toast.success('Đã huỷ món')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void ordersQuery.refetch()
      void tabQuery.refetch()
    } finally {
      setCancellingItemId(null)
    }
  }

  if (paidResult) {
    return (
      <GuestPaymentSuccess
        tableName={paidResult.tableName}
        tabLabel={paidResult.tabLabel}
        payment={paidResult.payment}
      />
    )
  }

  if (isLoading || isResolving) {
    return <OrdersViewState state="loading" />
  }

  if (isMissingTab) {
    return <OrdersViewState state="missing-tab" />
  }

  if (hasError || !session || !tab) {
    return <OrdersViewState state="error" errorMessage={errorMessage} onRetry={refetchAll} />
  }

  const prioritizeItems = tab.settlementStatus === 'WAITING_SERVICE'

  return (
    <>
      <OrdersHeader
        session={session}
        tab={tab}
        hasOrders={batches.length > 0}
        hasSummary={summary.itemCount > 0}
        realtimeStatus={realtimeStatus}
      />
      <GuestServiceRequestPanel paymentReceived={prioritizeItems} />
      {prioritizeItems ? (
        <>
          <OrdersBatchList
            batches={batches}
            hasSummary={summary.itemCount > 0}
            cancellingItemId={cancellingItemId}
            onCancel={(selectedItem) => void handleCancelItem(selectedItem)}
            reserveFooterSpace={false}
          />
          <GuestPaymentQrPanel />
          {summary.itemCount > 0 ? <div className="h-20" aria-hidden="true" /> : null}
        </>
      ) : (
        <>
          <GuestPaymentQrPanel />
          <OrdersBatchList
            batches={batches}
            hasSummary={summary.itemCount > 0}
            cancellingItemId={cancellingItemId}
            onCancel={(selectedItem) => void handleCancelItem(selectedItem)}
          />
        </>
      )}
      <OrdersSummaryFooter
        totalAmount={summary.totalAmount}
        itemCount={summary.itemCount}
        canAddMore={!tab.orderingPaused}
      />
      <ConfirmationDialog />
    </>
  )
}
