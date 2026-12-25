'use client'

import CancelOrderItemDialog from '@/app/manage/orders/_components/cancel-order-item-dialog'
import CheckoutSessionDialog from '@/app/manage/orders/_components/checkout-session-dialog'
import OrderBatchCard from '@/app/manage/orders/_components/order-batch-card'
import OrderFilters from '@/app/manage/orders/_components/order-filters'
import OrderItemDetailSheet from '@/app/manage/orders/_components/order-item-detail-sheet'
import ServiceRequestQueue from '@/app/manage/orders/_components/service-request-queue'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import ordersApi from '@/apis/orders.api'
import serviceRequestsApi from '@/apis/service-requests.api'
import { STAFF_ORDER_FILTER_OPTIONS, type StaffOrderStatusFilter } from '@/constants/order-item-status'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getDefaultDateRange, toDateKey } from '@/lib/utils/date'
import { countStaffOrderItemsByStatus, filterStaffOrderBatches } from '@/lib/utils/order'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { orderQueryKeys, useStaffOrdersQuery, useUpdateStaffItemStatusMutation } from '@/queries/use-orders'
import { serviceRequestQueryKeys } from '@/queries/use-service-requests'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type { OrderItemType, ServiceRequestCreatedEventType, StaffOrdersQueryType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

type OrdersViewMode = 'active' | 'history'

const isDateKey = (value: string | null): value is string => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
}

const parseDateKey = (value: string, endOfDay: boolean) => {
  const [year, month, day] = value.split('-').map(Number)
  return endOfDay ? new Date(year, month - 1, day, 23, 59, 59, 999) : new Date(year, month - 1, day)
}

export default function OrdersView() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const viewParam = searchParams.get('view')
  const view: OrdersViewMode = viewParam === 'history' ? 'history' : 'active'
  const statusParam = searchParams.get('status')
  const statusFilter: StaffOrderStatusFilter =
    STAFF_ORDER_FILTER_OPTIONS.find((option) => option.value === statusParam)?.value ?? 'ALL'
  const defaultRange = getDefaultDateRange()
  const defaultFromKey = toDateKey(defaultRange.fromDate)
  const defaultToKey = toDateKey(defaultRange.toDate)
  const fromParam = searchParams.get('from')
  const toParam = searchParams.get('to')
  const validRange =
    isDateKey(fromParam) && isDateKey(toParam) && fromParam <= toParam ? { from: fromParam, to: toParam } : null
  const hasValidUrlRange = validRange !== null
  const fromKey = validRange?.from ?? defaultFromKey
  const toKey = validRange?.to ?? defaultToKey
  const fromDate = useMemo(() => parseDateKey(fromKey, false), [fromKey])
  const toDate = useMemo(() => parseDateKey(toKey, true), [toKey])
  const [searchQuery, setSearchQuery] = useState('')
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [detailItem, setDetailItem] = useState<OrderItemType | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{
    item: Pick<OrderItemType, 'id' | 'nameSnapshot' | 'quantity'>
    tableName: string
  } | null>(null)
  const [checkoutSessionId, setCheckoutSessionId] = useState<string | null>(null)

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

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
  const showReadyItemToast = async (itemId: string) => {
    try {
      const data = await queryClient.fetchQuery({
        queryKey: orderQueryKeys.staffOrders({ view: 'active' }),
        queryFn: () => ordersApi.staff.list({ view: 'active' }),
        staleTime: 0,
      })

      for (const batch of data.batches) {
        const item = batch.orderItems.find((orderItem) => orderItem.id === itemId)

        if (!item) continue

        if (item.status !== 'READY') return

        toast.info(`Bếp đã xong · ${item.nameSnapshot} ×${item.quantity}`, {
          description: batch.session.tableName,
        })
        return
      }
    } catch {
      // Fall back to a generic alert when the refreshed order data is unavailable.
    }

    toast.info('Có món bếp đã xong, chờ giao ra bàn')
  }

  const showServiceRequestToast = async (payload: ServiceRequestCreatedEventType) => {
    const fallbackLabel = payload.type === 'CALL_STAFF' ? 'Khách đang gọi nhân viên' : 'Khách yêu cầu thanh toán'

    try {
      const requests = await queryClient.fetchQuery({
        queryKey: serviceRequestQueryKeys.staff,
        queryFn: async () => (await serviceRequestsApi.staff.list()).requests,
        staleTime: 0,
      })
      const request = requests.find((item) => item.id === payload.requestId && item.sessionId === payload.sessionId)

      if (request) {
        if (request.status !== 'PENDING') return

        toast.info(fallbackLabel, { description: request.session.tableName })
        return
      }
    } catch {
      // Fall back to a generic alert when the refreshed request data is unavailable.
    }

    toast.info(fallbackLabel)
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
        void showServiceRequestToast(event.payload)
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
        void showReadyItemToast(event.payload.itemId)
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
  const matchingBatches = useMemo(
    () => filterStaffOrderBatches(batches, { query: searchQuery, status: 'ALL' }),
    [batches, searchQuery],
  )
  const statusCounts = useMemo(() => countStaffOrderItemsByStatus(matchingBatches), [matchingBatches])
  const filteredBatches = useMemo(
    () =>
      statusFilter === 'ALL'
        ? matchingBatches
        : filterStaffOrderBatches(matchingBatches, { query: '', status: statusFilter }),
    [matchingBatches, statusFilter],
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
  const filterCounts = {
    ALL: Object.values(statusCounts).reduce((total, count) => total + count, 0),
    READY: statusCounts.READY,
    PENDING: statusCounts.PENDING,
    IN_PROGRESS: statusCounts.ACCEPTED + statusCounts.PREPARING,
    SERVED: statusCounts.SERVED,
    CLOSED: statusCounts.CANCELLED + statusCounts.REJECTED,
  }

  const handleResetDateFilter = () => {
    updateQuery({ from: null, to: null })
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    updateQuery({ from: toDateKey(from), to: toDateKey(to) })
  }

  const handleViewChange = (value: string) => {
    const nextView: OrdersViewMode = value === 'history' ? 'history' : 'active'
    updateQuery({ view: nextView === 'history' ? 'history' : null })
  }

  const handleStatusFilterChange = (value: string) => {
    const nextFilter = STAFF_ORDER_FILTER_OPTIONS.find((option) => option.value === value)?.value
    if (!nextFilter) return
    updateQuery({ status: nextFilter === 'ALL' ? null : nextFilter })
  }

  const handleClearFilters = () => {
    setSearchQuery('')
    updateQuery({ status: null })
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
    <div className="mt-4 space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={view} onValueChange={handleViewChange}>
            <TabsList className="h-auto" aria-label="Phạm vi đơn hàng">
              <TabsTrigger value="active" className="min-h-11 text-sm">
                Đang phục vụ
              </TabsTrigger>
              <TabsTrigger value="history" className="min-h-11 text-sm">
                Lịch sử
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <span
            className={cn(
              'text-xs font-medium',
              realtimeStatus === 'connected' ? 'text-status-success' : 'text-status-warning',
            )}
          >
            {realtimeLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-72">
            <MagnifyingGlassIcon className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Tìm theo bàn, tên khách hoặc món"
              placeholder="Tìm bàn, khách hoặc món"
              className="h-11 pl-8"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onClick={() => void ordersQuery.refetch()}
            disabled={ordersQuery.isFetching}
            aria-label="Tải lại danh sách đơn"
          >
            <ArrowsClockwiseIcon className={cn('size-3.5', ordersQuery.isFetching && 'animate-spin')} />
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

      {view === 'active' && <ServiceRequestQueue />}

      <ToggleGroup
        type="single"
        value={statusFilter}
        variant="outline"
        size="sm"
        aria-label="Lọc món theo trạng thái"
        className="grid w-full grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        onValueChange={handleStatusFilterChange}
      >
        {STAFF_ORDER_FILTER_OPTIONS.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className="h-auto min-h-11 justify-between gap-2 px-3 text-xs whitespace-normal sm:text-sm"
          >
            {option.label}
            {ordersQuery.isSuccess && (
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  option.value === 'READY' && filterCounts.READY > 0 && 'rounded-md bg-emerald-800 px-1.5 text-white',
                )}
              >
                {filterCounts[option.value]}
              </span>
            )}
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
          <WarningCircleIcon />
          <AlertTitle>Không thể tải danh sách đơn</AlertTitle>
          <AlertDescription>{getApiErrorMessage(ordersQuery.error)}</AlertDescription>
          <AlertAction>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 px-3"
              onClick={() => void ordersQuery.refetch()}
            >
              <ArrowsClockwiseIcon data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : filteredBatches.length === 0 ? (
        <Empty className="border border-dashed border-border bg-card/60">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ClipboardTextIcon />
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
                  ? 'Đơn sẽ xuất hiện tại đây khi khách gửi món.'
                  : 'Chọn khoảng ngày khác để xem các đơn đã đóng.'}
            </EmptyDescription>
          </EmptyHeader>
          {batches.length > 0 ? (
            <EmptyContent>
              <Button type="button" variant="outline" className="h-11" onClick={handleClearFilters}>
                <XIcon data-icon="inline-start" />
                Xóa bộ lọc
              </Button>
            </EmptyContent>
          ) : view === 'history' && hasValidUrlRange && (fromKey !== defaultFromKey || toKey !== defaultToKey) ? (
            <EmptyContent>
              <Button type="button" variant="outline" className="h-11" onClick={handleResetDateFilter}>
                Về hôm nay
              </Button>
            </EmptyContent>
          ) : null}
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
      />
    </div>
  )
}
