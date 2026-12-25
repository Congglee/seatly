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
import { isMissingGuestSession } from '@/lib/guest/errors'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getGuestOrdersSummary } from '@/lib/utils/order'
import { orderQueryKeys, useCancelGuestOrderItemMutation, useGuestOrdersQuery } from '@/queries/use-orders'
import { guestQueryKeys, useGuestSessionQuery } from '@/queries/use-guest'
import { serviceRequestQueryKeys } from '@/queries/use-service-requests'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type { OrderItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

export default function OrdersContent() {
  const queryClient = useQueryClient()
  const sessionQuery = useGuestSessionQuery()
  const ordersQuery = useGuestOrdersQuery()
  const cancelItemMutation = useCancelGuestOrderItemMutation()
  const [cancellingItemId, setCancellingItemId] = useState<string | null>(null)
  const [ConfirmationDialog, confirm] = useConfirm({
    title: 'Huỷ món',
    description: 'Chỉ món đang chờ bếp mới có thể huỷ.',
    confirmLabel: 'Huỷ món',
    variant: 'destructive',
  })
  const session = sessionQuery.data
  const { paidResult, isResolving, handleRealtimeEvent } = useGuestSessionOutcome({
    session,
    sessionError: sessionQuery.error,
  })
  const syncAfterConnect = async () => {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: orderQueryKeys.guestOrders }),
      queryClient.cancelQueries({ queryKey: guestQueryKeys.session }),
      queryClient.cancelQueries({ queryKey: serviceRequestQueryKeys.guest }),
      queryClient.cancelQueries({ queryKey: paymentQrQueryKeys.guest }),
    ])
    await Promise.all([
      ordersQuery.refetch(),
      sessionQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.guest }),
      queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest }),
    ])
  }
  const { status: realtimeStatus } = useOrderRealtime({
    mode: 'guest',
    enabled: Boolean(session) && !paidResult,
    onEvent: (event) => {
      if (handleRealtimeEvent(event)) return
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.guestOrders })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.session })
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
  const isLoading = sessionQuery.isLoading || ordersQuery.isLoading
  const isMissingSession =
    (sessionQuery.isError && isMissingGuestSession(sessionQuery.error)) ||
    (ordersQuery.isError && isMissingGuestSession(ordersQuery.error))
  const hasError = !isLoading && !isMissingSession && (sessionQuery.isError || ordersQuery.isError || !session)
  const errorMessage = hasError ? getApiErrorMessage(sessionQuery.error ?? ordersQuery.error) : null

  const refetchAll = () => {
    void sessionQuery.refetch()
    void ordersQuery.refetch()
  }

  const handleCancelItem = async (item: OrderItemType) => {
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
      void sessionQuery.refetch()
    } finally {
      setCancellingItemId(null)
    }
  }

  if (paidResult) {
    return (
      <GuestPaymentSuccess
        tableName={paidResult.tableName}
        guestDisplayName={paidResult.guestDisplayName}
        payment={paidResult.payment}
      />
    )
  }

  if (isLoading || isResolving) {
    return <OrdersViewState state="loading" />
  }

  if (isMissingSession) {
    return <OrdersViewState state="missing-session" />
  }

  if (hasError || !session) {
    return <OrdersViewState state="error" errorMessage={errorMessage} onRetry={refetchAll} />
  }

  const prioritizeItems = session.settlementStatus === 'WAITING_SERVICE'

  return (
    <>
      <OrdersHeader
        session={session}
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
        canAddMore={!session.orderingPaused}
      />
      <ConfirmationDialog />
    </>
  )
}
