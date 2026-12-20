'use client'

import CancelOrderItemDialog from '@/app/manage/orders/_components/cancel-order-item-dialog'
import CheckoutSessionDialog from '@/app/manage/orders/_components/checkout-session-dialog'
import OrderBatchCard from '@/app/manage/orders/_components/order-batch-card'
import OrderFilters from '@/app/manage/orders/_components/order-filters'
import OrderItemDetailSheet from '@/app/manage/orders/_components/order-item-detail-sheet'
import ServiceRequestQueue from '@/app/manage/orders/_components/service-request-queue'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { STAFF_ORDER_FILTER_OPTIONS, type StaffOrderStatusFilter } from '@/constants/order-item-status'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getDefaultDateRange } from '@/lib/utils/date'
import { countStaffOrderItemsByStatus, filterStaffOrderBatches } from '@/lib/utils/order'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { orderQueryKeys, useStaffOrdersQuery, useUpdateStaffItemStatusMutation } from '@/queries/use-orders'
import { serviceRequestQueryKeys } from '@/queries/use-service-requests'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type { OrderItemType, StaffOrdersQueryType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ClipboardList, RefreshCw, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

type OrdersViewMode = 'active' | 'history'

export default function OrdersView() {
  const queryClient = useQueryClient()
  const [view, setView] = useState<OrdersViewMode>('active')
  const [fromDate, setFromDate] = useState(() => getDefaultDateRange().fromDate)
  const [toDate, setToDate] = useState(() => getDefaultDateRange().toDate)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StaffOrderStatusFilter>('ALL')
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [detailItem, setDetailItem] = useState<OrderItemType | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{
    item: Pick<OrderItemType, 'id' | 'nameSnapshot' | 'quantity'>
    tableName: string
  } | null>(null)
  const [checkoutSessionId, setCheckoutSessionId] = useState<string | null>(null)

  const queryParams = useMemo<StaffOrdersQueryType>(
    () => ({
      view,
      ...(view === 'history'
        ? {
            from: fromDate.toISOString(),
            to: toDate.toISOString(),
          }
        : {}),
    }),
    [fromDate, toDate, view],
  )
  const ordersQuery = useStaffOrdersQuery(queryParams)
  const updateItemStatusMutation = useUpdateStaffItemStatusMutation()
  const syncAfterConnect = async () => {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: orderQueryKeys.staffOrdersRoot }),
      queryClient.cancelQueries({ queryKey: serviceRequestQueryKeys.staffRoot }),
      queryClient.cancelQueries({ queryKey: checkoutQueryKeys.billRoot }),
      queryClient.cancelQueries({ queryKey: paymentQrQueryKeys.root }),
    ])
    await Promise.all([
      ordersQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.staffRoot }),
      queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot }),
      queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root }),
    ])
  }
  const { status: realtimeStatus } = useOrderRealtime({
    mode: 'staff',
    onEvent: (event) => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })

      if (
        event.type === 'service_request.created' ||
        event.type === 'service_request.updated' ||
        event.type === 'payment.confirmed' ||
        event.type === 'session.closed'
      ) {
        void queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.staffRoot })
      }

      if (event.type === 'service_request.created') {
        toast.info(event.payload.type === 'CALL_STAFF' ? 'Khách đang gọi nhân viên' : 'Khách yêu cầu thanh toán')
      }

      if (event.type === 'payment.qr.changed' && event.payload.change === 'reported') {
        toast.info('Khách đã báo chuyển khoản')
      }

      if (event.type === 'payment.settlement.changed') {
        void queryClient.invalidateQueries({ queryKey: ['tables'] })

        if (event.payload.settlementStatus === 'WAITING_SERVICE') {
          toast.info('Đã nhận đủ tiền thanh toán', {
            description: 'Bàn đang tạm khóa gọi thêm và chờ giao đủ món.',
          })
        } else if (event.payload.settlementStatus === 'REVIEW') {
          toast.warning('Bàn cần chủ quán đối soát thanh toán', {
            description: 'Không thu thêm tiền hoặc đóng phiên cho tới khi xử lý xong.',
          })
        }
      }

      if (event.type === 'item.status_changed' && event.payload.toStatus === 'READY') {
        toast.info('Có món vừa xong, sẵn sàng giao ra bàn')
      }
    },
    onConnect: () => {
      void syncAfterConnect()
    },
    onTerminalTokenError: (error) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const batches = useMemo(() => ordersQuery.data?.batches ?? [], [ordersQuery.data?.batches])
  const statusCounts = useMemo(() => countStaffOrderItemsByStatus(batches), [batches])
  const filteredBatches = useMemo(
    () =>
      filterStaffOrderBatches(batches, {
        query: searchQuery,
        status: statusFilter,
      }),
    [batches, searchQuery, statusFilter],
  )
  const firstBatchIdBySession = useMemo(() => {
    const result = new Map<string, string>()

    for (const batch of filteredBatches) {
      if (!result.has(batch.session.id)) {
        result.set(batch.session.id, batch.id)
      }
    }

    return result
  }, [filteredBatches])
  const inProgressCount = statusCounts.ACCEPTED + statusCounts.PREPARING
  const stats = [
    { label: 'Chờ bếp', value: statusCounts.PENDING, tone: 'text-amber-700 dark:text-amber-300' },
    { label: 'Đang làm', value: inProgressCount, tone: 'text-sky-700 dark:text-sky-300' },
    { label: 'Sẵn sàng giao', value: statusCounts.READY, tone: 'text-emerald-700 dark:text-emerald-300' },
    { label: 'Đã giao', value: statusCounts.SERVED, tone: 'text-muted-foreground' },
  ]

  const handleResetDateFilter = () => {
    const nextRange = getDefaultDateRange()

    setFromDate(nextRange.fromDate)
    setToDate(nextRange.toDate)
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    setFromDate(from)
    setToDate(to)
  }

  const handleServeItem = async (item: OrderItemType) => {
    if (pendingItemId) return

    setPendingItemId(item.id)

    try {
      await updateItemStatusMutation.mutateAsync({
        itemId: item.id,
        body: {
          status: 'SERVED',
        },
      })
      toast.success('Đã đánh dấu món đã giao')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void ordersQuery.refetch()
    } finally {
      setPendingItemId(null)
    }
  }

  const handleCancelSubmit = async (note: string) => {
    if (!cancelTarget) return

    setPendingItemId(cancelTarget.item.id)

    try {
      await updateItemStatusMutation.mutateAsync({
        itemId: cancelTarget.item.id,
        body: {
          status: 'CANCELLED',
          note,
        },
      })
      toast.success('Đã huỷ món')
    } catch (error) {
      void ordersQuery.refetch()
      throw error
    } finally {
      setPendingItemId(null)
    }
  }

  const realtimeLabel =
    realtimeStatus === 'connected'
      ? 'Đang cập nhật trực tiếp'
      : realtimeStatus === 'connecting'
        ? 'Đang kết nối...'
        : 'Mất kết nối · đang thử lại'

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={view} onValueChange={(value) => setView(value as OrdersViewMode)}>
            <TabsList className="h-9">
              <TabsTrigger value="active" className="text-xs">
                Đang phục vụ
              </TabsTrigger>
              <TabsTrigger value="history" className="text-xs">
                Lịch sử
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <span
            className={cn(
              'text-xs font-medium',
              realtimeStatus === 'connected'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400',
            )}
          >
            {realtimeLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-64">
            <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Lọc theo bàn, tên khách hoặc món"
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => void ordersQuery.refetch()}
            disabled={ordersQuery.isFetching}
            aria-label="Tải lại danh sách đơn"
          >
            <RefreshCw className={cn('size-3.5', ordersQuery.isFetching && 'animate-spin')} />
          </Button>
        </div>
      </div>

      {view === 'history' ? (
        <OrderFilters
          fromDate={fromDate}
          toDate={toDate}
          onDateRangeChange={handleDateRangeChange}
          onReset={handleResetDateFilter}
        />
      ) : null}

      {view === 'active' ? (
        <>
          <ServiceRequestQueue />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {stats.map((stat) => (
              <Card key={stat.label}>
                <CardHeader className="gap-1 space-y-0 p-4">
                  <CardDescription className="text-xs font-medium">{stat.label}</CardDescription>
                  {ordersQuery.isLoading ? (
                    <Skeleton className="h-8 w-12" />
                  ) : (
                    <CardTitle className={cn('text-2xl tabular-nums', stat.tone)}>{stat.value}</CardTitle>
                  )}
                </CardHeader>
              </Card>
            ))}
          </div>
        </>
      ) : null}

      <ToggleGroup
        type="single"
        value={statusFilter}
        variant="outline"
        size="sm"
        className="flex flex-wrap"
        onValueChange={(value) => {
          if (value) setStatusFilter(value as StaffOrderStatusFilter)
        }}
      >
        {STAFF_ORDER_FILTER_OPTIONS.map((option) => (
          <ToggleGroupItem key={option.value} value={option.value}>
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {ordersQuery.isLoading ? (
        <div className="flex flex-col gap-3" role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Đang tải danh sách đơn...</span>
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index} aria-hidden="true">
              <CardContent className="flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-4 w-40" />
                </div>
                <div className="mt-2 flex flex-col gap-2">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-8 w-32" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : ordersQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Không thể tải danh sách đơn</AlertTitle>
          <AlertDescription>{getApiErrorMessage(ordersQuery.error)}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="outline" size="sm" onClick={() => void ordersQuery.refetch()}>
              <RefreshCw data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : filteredBatches.length === 0 ? (
        <Empty className="border border-dashed border-border bg-card/60">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardList />
            </EmptyMedia>
            <EmptyTitle>
              {batches.length > 0
                ? 'Không có món phù hợp với bộ lọc'
                : view === 'active'
                  ? 'Chưa có món nào đang phục vụ'
                  : 'Chưa có đơn trong khoảng thời gian này'}
            </EmptyTitle>
            <EmptyDescription>
              {batches.length > 0
                ? 'Thử đổi từ khoá tìm kiếm hoặc chọn trạng thái khác.'
                : view === 'active'
                  ? 'Khi khách gửi món hoặc bạn mở đơn mới, đơn sẽ xuất hiện tại đây.'
                  : 'Chọn khoảng ngày khác để xem các đơn đã đóng.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="space-y-4">
          {filteredBatches.map((batch) => (
            <OrderBatchCard
              key={batch.id}
              batch={batch}
              pendingItemId={pendingItemId}
              onServe={(item) => void handleServeItem(item)}
              onCancel={(item) => setCancelTarget({ item, tableName: batch.session.tableName })}
              onViewDetails={setDetailItem}
              onCheckout={
                batch.session.status === 'OPEN' && firstBatchIdBySession.get(batch.session.id) === batch.id
                  ? () => setCheckoutSessionId(batch.session.id)
                  : undefined
              }
            />
          ))}
        </div>
      )}

      <CancelOrderItemDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        item={cancelTarget?.item ?? null}
        contextLabel={cancelTarget?.tableName ?? ''}
        onSubmit={handleCancelSubmit}
      />
      <OrderItemDetailSheet
        open={detailItem !== null}
        onOpenChange={(open) => {
          if (!open) setDetailItem(null)
        }}
        item={detailItem}
      />
      <CheckoutSessionDialog
        open={checkoutSessionId !== null}
        sessionId={checkoutSessionId}
        onOpenChange={(open) => {
          if (!open) setCheckoutSessionId(null)
        }}
        onRequestCancelItem={(item, contextLabel) => setCancelTarget({ item, tableName: contextLabel })}
      />
    </div>
  )
}
