'use client'

import CancelOrderItemDialog, {
  type CancelOrderItemTarget,
} from '@/app/manage/orders/_components/cancel-order-item-dialog'
import CheckoutSessionDialog from '@/app/manage/orders/_components/checkout-session-dialog'
import MoveOrderItemsDialog, {
  type MoveOrderItemsTarget,
} from '@/app/manage/orders/_components/move-order-items-dialog'
import OrderFilters from '@/app/manage/orders/_components/order-filters'
import OrderItemDetailSheet from '@/app/manage/orders/_components/order-item-detail-sheet'
import OrderTableBoard from '@/app/manage/orders/_components/order-table-board'
import type { OrderBoardTab } from '@/app/manage/orders/_components/order-group-section'
import ServiceRequestQueue from '@/app/manage/orders/_components/service-request-queue'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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
import {
  countStaffOrderItemsByStatus,
  filterStaffOrderBatches,
  getTableTabLabel,
  LIVE_ORDER_ITEM_STATUSES,
} from '@/lib/utils/order'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import {
  orderQueryKeys,
  useBulkUpdateStaffItemStatusMutation,
  useStaffOrdersQuery,
  useUpdateStaffItemStatusMutation,
} from '@/queries/use-orders'
import { serviceRequestQueryKeys } from '@/queries/use-service-requests'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type {
  ServiceRequestCreatedEventType,
  StaffOrdersQueryType,
  StaffTabOrderBatchType,
  TabOrderItemType,
} from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ArrowsLeftRightIcon } from '@phosphor-icons/react/dist/csr/ArrowsLeftRight'
import { BowlSteamIcon } from '@phosphor-icons/react/dist/csr/BowlSteam'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'
import { DotsThreeVerticalIcon } from '@phosphor-icons/react/dist/csr/DotsThreeVertical'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

type OrdersViewMode = 'active' | 'history'

const EMPTY_SELECTED_IDS: ReadonlySet<string> = new Set()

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
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const filtered = statusFilter !== 'ALL' || searchQuery.trim().length > 0
  const toggleCollapsed = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const [pendingItemId, setPendingItemId] = useState<string | null>(null)
  const [isBulkPending, setIsBulkPending] = useState(false)
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set())
  const [detailItem, setDetailItem] = useState<TabOrderItemType | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{
    items: CancelOrderItemTarget[]
  } | null>(null)
  const [checkoutTabId, setCheckoutTabId] = useState<string | null>(null)
  const [moveTarget, setMoveTarget] = useState<MoveOrderItemsTarget | null>(null)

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

  const toggleSelection = (ids: string[], checked: boolean) => {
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
  const bulkUpdateMutation = useBulkUpdateStaffItemStatusMutation()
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
          description: getTableTabLabel(batch.session.tableName, item.tab.label),
        })
        return
      }
    } catch {
      // Fall back to a generic alert when the refreshed order data is unavailable.
    }

    toast.info('Có món bếp đã xong, chờ giao ra bàn')
  }

  const showServiceRequestToast = async (payload: ServiceRequestCreatedEventType) => {
    const fallbackLabel =
      payload.type === 'CALL_STAFF' ? 'Khách đang gọi nhân viên' : 'Khách yêu cầu thanh toán cho một nhóm'

    try {
      const requests = await queryClient.fetchQuery({
        queryKey: serviceRequestQueryKeys.staff,
        queryFn: async () => (await serviceRequestsApi.staff.list()).requests,
        staleTime: 0,
      })
      const request = requests.find((item) => item.id === payload.requestId && item.sessionId === payload.sessionId)

      if (request) {
        if (request.status !== 'PENDING') return

        toast.info(fallbackLabel, {
          description: request.tab
            ? getTableTabLabel(request.session.tableName, request.tab.label)
            : request.session.tableName,
        })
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
      void queryClient.invalidateQueries({ queryKey: ['sessions'] })
      void queryClient.invalidateQueries({ queryKey: ['tables'] })

      if (
        event.type === 'service_request.created' ||
        event.type === 'service_request.updated' ||
        event.type === 'payment.confirmed' ||
        event.type === 'session.closed' ||
        event.type === 'bill_tab.closed' ||
        event.type === 'bill_tab.updated'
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
        if (event.payload.settlementStatus === 'WAITING_SERVICE') {
          toast.info('Một nhóm đã nhận đủ tiền thanh toán', {
            description: 'Nhóm đó đang tạm khóa gọi thêm và chờ giao đủ món.',
          })
        } else if (event.payload.settlementStatus === 'REVIEW') {
          toast.warning('Một nhóm cần chủ quán đối soát thanh toán', {
            description: 'Không thu thêm tiền hoặc đóng nhóm cho tới khi xử lý xong.',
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
  const activeViewBatches = useMemo(() => {
    if (view !== 'active') return batches

    return batches
      .map((batch) => ({
        ...batch,
        orderItems: batch.orderItems.filter((item) => item.tab.status === 'OPEN'),
      }))
      .filter((batch) => batch.orderItems.length > 0)
  }, [batches, view])
  const matchingBatches = useMemo(
    () => filterStaffOrderBatches(activeViewBatches, { query: searchQuery, status: 'ALL' }),
    [activeViewBatches, searchQuery],
  )
  const statusCounts = useMemo(() => countStaffOrderItemsByStatus(matchingBatches), [matchingBatches])
  const filteredBatches = useMemo(
    () =>
      statusFilter === 'ALL'
        ? matchingBatches
        : filterStaffOrderBatches(matchingBatches, { query: '', status: statusFilter }),
    [matchingBatches, statusFilter],
  )
  const groupedSessions = useMemo(() => {
    const groups = new Map<string, StaffTabOrderBatchType[]>()
    const readySessions = new Set<string>()

    for (const batch of filteredBatches) {
      if (view === 'active' && batch.orderItems.some((item) => item.status === 'READY'))
        readySessions.add(batch.session.id)
      const existing = groups.get(batch.session.id)

      if (existing) {
        existing.push(batch)
      } else {
        groups.set(batch.session.id, [batch])
      }
    }

    const sessions = Array.from(groups.values())
    if (view === 'history') return sessions
    return sessions.sort(
      (a, b) => Number(readySessions.has(b[0].session.id)) - Number(readySessions.has(a[0].session.id)),
    )
  }, [filteredBatches, view])
  const allTablesCollapsed = groupedSessions.every(([batch]) => collapsed.has(batch.session.id))

  const selectableIds = useMemo(() => {
    if (view !== 'active') return new Set<string>()

    const ids = new Set<string>()
    for (const batch of filteredBatches) {
      if (batch.session.status !== 'OPEN') continue
      for (const item of batch.orderItems) {
        if (item.tab.status === 'OPEN' && LIVE_ORDER_ITEM_STATUSES.includes(item.status)) {
          ids.add(item.id)
        }
      }
    }
    return ids
  }, [filteredBatches, view])

  useEffect(() => {
    setSelectedItemIds((previous) => {
      let changed = false
      const next = new Set<string>()

      for (const id of previous) {
        if (selectableIds.has(id)) {
          next.add(id)
        } else {
          changed = true
        }
      }

      return changed ? next : previous
    })
  }, [selectableIds])

  const selectedEntries = useMemo(() => {
    if (selectedItemIds.size === 0 || view !== 'active') return []

    const entries: Array<{ batch: StaffTabOrderBatchType; item: TabOrderItemType }> = []
    for (const batch of filteredBatches) {
      for (const item of batch.orderItems) {
        if (selectedItemIds.has(item.id)) entries.push({ batch, item })
      }
    }
    return entries
  }, [filteredBatches, selectedItemIds, view])

  const selectedReadyItems = selectedEntries
    .filter(
      ({ batch, item }) => batch.session.status === 'OPEN' && item.tab.status === 'OPEN' && item.status === 'READY',
    )
    .map(({ item }) => item)
  const selectedSameTab =
    selectedEntries.length > 0 &&
    selectedEntries.every(
      ({ batch, item }) =>
        batch.session.id === selectedEntries[0].batch.session.id &&
        batch.session.status === 'OPEN' &&
        item.tabId === selectedEntries[0].item.tabId &&
        item.tab.status === 'OPEN',
    )
  const selectionBusy = isBulkPending || pendingItemId !== null
  const selectedTableCount = new Set(selectedEntries.map(({ batch }) => batch.session.id)).size

  const filterCounts = {
    ALL: Object.values(statusCounts).reduce((total, count) => total + count, 0),
    READY: statusCounts.READY,
    PENDING: statusCounts.PENDING,
    IN_PROGRESS: statusCounts.ACCEPTED + statusCounts.PREPARING,
    SERVED: statusCounts.SERVED,
    CLOSED: statusCounts.CANCELLED + statusCounts.REJECTED,
  }

  const handleResetDateFilter = () => {
    clearSelection()
    updateQuery({ from: null, to: null })
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    clearSelection()
    updateQuery({ from: toDateKey(from), to: toDateKey(to) })
  }

  const handleViewChange = (value: string) => {
    clearSelection()
    const nextView: OrdersViewMode = value === 'history' ? 'history' : 'active'
    updateQuery({ view: nextView === 'history' ? 'history' : null })
  }

  const handleStatusFilterChange = (value: string) => {
    const nextFilter = STAFF_ORDER_FILTER_OPTIONS.find((option) => option.value === value)?.value
    if (!nextFilter) return
    clearSelection()
    updateQuery({ status: nextFilter === 'ALL' ? null : nextFilter })
  }

  const handleSearchChange = (value: string) => {
    clearSelection()
    setSearchQuery(value)
  }

  const handleClearFilters = () => {
    clearSelection()
    setSearchQuery('')
    updateQuery({ status: null })
  }

  const handleServeItem = async (item: TabOrderItemType) => {
    if (pendingItemId || isBulkPending) return

    setPendingItemId(item.id)

    try {
      await updateItemStatusMutation.mutateAsync({
        itemId: item.id,
        body: {
          status: 'SERVED',
        },
      })
      removeSelectedIds([item.id])
      toast.success('Đã đánh dấu món đã giao')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void ordersQuery.refetch()
    } finally {
      setPendingItemId(null)
    }
  }

  const handleBulkServe = async (items: TabOrderItemType[]) => {
    const readyItems = items.filter((item) => item.status === 'READY' && item.tab.status === 'OPEN')

    if (readyItems.length === 0 || selectionBusy) return

    setIsBulkPending(true)

    try {
      const result = await bulkUpdateMutation.mutateAsync({
        itemIds: readyItems.map((item) => item.id),
        body: { status: 'SERVED' },
      })

      if (result.updatedIds.length > 0) {
        removeSelectedIds(result.updatedIds)
        toast.success(`Đã xác nhận giao ${result.updatedIds.length} món`)
      }

      if (result.failed.length > 0) {
        toast.error(`Không thể giao ${result.failed.length} món: ${getApiErrorMessage(result.failed[0].error)}`)
        void ordersQuery.refetch()
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void ordersQuery.refetch()
    } finally {
      setIsBulkPending(false)
    }
  }

  const handleCancelSubmit = async (note: string) => {
    const target = cancelTarget

    if (!target || target.items.length === 0 || isBulkPending) return

    setIsBulkPending(true)

    try {
      const result = await bulkUpdateMutation.mutateAsync({
        itemIds: target.items.map((item) => item.id),
        body: {
          status: 'CANCELLED',
          note,
        },
      })

      if (result.updatedIds.length > 0) {
        removeSelectedIds(result.updatedIds)
        toast.success(result.updatedIds.length === 1 ? 'Đã huỷ món' : `Đã huỷ ${result.updatedIds.length} món`)
      }

      if (result.failed.length > 0) {
        const failedIds = new Set(result.failed.map((failure) => failure.itemId))
        setCancelTarget((previous) =>
          previous ? { ...previous, items: previous.items.filter((item) => failedIds.has(item.id)) } : previous,
        )
        void ordersQuery.refetch()
        throw result.failed[0].error
      }
    } catch (error) {
      void ordersQuery.refetch()
      throw error
    } finally {
      setIsBulkPending(false)
    }
  }

  const handleOpenCancelItem = (item: TabOrderItemType, contextLabel: string) => {
    setCancelTarget({
      items: [
        {
          id: item.id,
          nameSnapshot: item.nameSnapshot,
          quantity: item.quantity,
          contextLabel,
        },
      ],
    })
  }

  const handleOpenBulkCancel = () => {
    if (selectedEntries.length === 0) return

    setCancelTarget({
      items: selectedEntries.map(({ item, batch }) => ({
        id: item.id,
        nameSnapshot: item.nameSnapshot,
        quantity: item.quantity,
        contextLabel: getTableTabLabel(batch.session.tableName, item.tab.label),
      })),
    })
  }

  const handleMoveItem = (batch: StaffTabOrderBatchType, item: TabOrderItemType) => {
    setMoveTarget({
      sessionId: batch.session.id,
      tableName: batch.session.tableName,
      sourceTabId: item.tabId,
      sourceTabLabel: item.tab.label,
      description: `${item.nameSnapshot} ×${item.quantity}`,
      itemIds: [item.id],
    })
  }

  const handleMoveBatch = (batch: StaffTabOrderBatchType, sourceTab: OrderBoardTab) => {
    const movableQuantity = batch.orderItems
      .filter((item) => item.tabId === sourceTab.id && item.status !== 'CANCELLED' && item.status !== 'REJECTED')
      .reduce((total, item) => total + item.quantity, 0)

    setMoveTarget({
      sessionId: batch.session.id,
      tableName: batch.session.tableName,
      sourceTabId: sourceTab.id,
      sourceTabLabel: sourceTab.label,
      description: `cả đợt (${movableQuantity} món)`,
      batchId: batch.id,
    })
  }

  const handleBulkMove = () => {
    if (!selectedSameTab || selectedEntries.length === 0) return

    const first = selectedEntries[0]

    setMoveTarget({
      sessionId: first.batch.session.id,
      tableName: first.batch.session.tableName,
      sourceTabId: first.item.tabId,
      sourceTabLabel: first.item.tab.label,
      description: `${selectedEntries.length} món đã chọn`,
      itemIds: selectedEntries.map(({ item }) => item.id),
    })
  }

  const realtimeLabel =
    realtimeStatus === 'connected'
      ? 'Đang cập nhật trực tiếp'
      : realtimeStatus === 'connecting'
        ? 'Đang kết nối...'
        : 'Mất kết nối · đang thử lại'

  return (
    <div
      className={cn(
        'mt-2 space-y-2 sm:mt-4 sm:space-y-4',
        view === 'active' && selectedEntries.length > 0 && 'pb-[calc(8rem+env(safe-area-inset-bottom))] lg:pb-24',
      )}
    >
      <div className="flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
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
              onChange={(event) => handleSearchChange(event.target.value)}
              aria-label="Tìm theo bàn, nhóm hoặc món"
              placeholder="Tìm bàn, nhóm hoặc món"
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

      <div className="flex gap-2 sm:block">
        <ToggleGroup
          type="single"
          value={statusFilter}
          variant="outline"
          size="sm"
          aria-label="Lọc món theo trạng thái"
          className="flex gap-2 sm:w-full sm:flex-wrap"
          onValueChange={handleStatusFilterChange}
        >
          {STAFF_ORDER_FILTER_OPTIONS.map((option) => (
            <ToggleGroupItem
              key={option.value}
              value={option.value}
              className={cn(
                'h-auto min-h-11 justify-between gap-2 px-2 text-xs whitespace-normal sm:px-3 sm:text-sm',
                option.value !== 'ALL' && option.value !== 'READY' && 'max-sm:hidden',
              )}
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="h-11 min-w-0 flex-1 gap-1 px-2 text-xs sm:hidden"
              aria-label="Lọc theo trạng thái khác"
            >
              <span className="truncate">
                {statusFilter === 'ALL' || statusFilter === 'READY'
                  ? 'Lọc thêm'
                  : STAFF_ORDER_FILTER_OPTIONS.find((option) => option.value === statusFilter)?.label}
              </span>
              <DotsThreeVerticalIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {STAFF_ORDER_FILTER_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                className={cn(
                  'min-h-11 justify-between gap-4',
                  statusFilter === option.value && 'bg-muted font-semibold',
                )}
                onSelect={() => handleStatusFilterChange(option.value)}
              >
                {option.label}{' '}
                {ordersQuery.isSuccess && <span className="tabular-nums">{filterCounts[option.value]}</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {ordersQuery.isLoading ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite" aria-busy="true">
          <span className="sr-only">Đang tải danh sách đơn...</span>
          {Array.from({ length: 2 }).map((_, index) => (
            <Card key={index} aria-hidden="true" className="overflow-hidden shadow-none">
              <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-4 w-36" />
                </div>
                <Skeleton className="h-11 w-28" />
              </div>
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-11 w-24" />
                </div>
                {Array.from({ length: 2 }).map((_, rowIndex) => (
                  <div key={rowIndex} className="flex items-start justify-between gap-3 py-1">
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-2/3" />
                    </div>
                    <Skeleton className="h-11 w-11" />
                  </div>
                ))}
              </div>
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
          {view === 'active' && !filtered && groupedSessions.length > 1 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium tabular-nums">{groupedSessions.length} bàn đang phục vụ</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11 gap-1.5"
                onClick={() =>
                  setCollapsed(
                    allTablesCollapsed ? new Set() : new Set(groupedSessions.map(([batch]) => batch.session.id)),
                  )
                }
              >
                <CaretDownIcon className={cn('size-4', !allTablesCollapsed && 'rotate-180')} />
                {allTablesCollapsed ? 'Mở rộng tất cả' : 'Thu gọn tất cả'}
              </Button>
            </div>
          )}
          {groupedSessions.map((sessionBatches) => {
            const session = sessionBatches[0].session

            return view === 'active' ? (
              <OrderTableBoard
                key={session.id}
                sessionId={session.id}
                sessionBatches={sessionBatches}
                mode="active"
                filtered={filtered}
                collapsed={collapsed}
                onToggleCollapsed={filtered ? undefined : toggleCollapsed}
                selectedItemIds={selectedItemIds}
                pendingItemId={pendingItemId}
                bulkPending={isBulkPending}
                onToggleItems={toggleSelection}
                onServeItem={(item) => void handleServeItem(item)}
                onServeItems={(items) => void handleBulkServe(items)}
                onCancelItem={handleOpenCancelItem}
                onMoveItem={handleMoveItem}
                onMoveBatch={handleMoveBatch}
                onViewDetails={setDetailItem}
                onCheckout={setCheckoutTabId}
              />
            ) : (
              <OrderTableBoard
                key={session.id}
                sessionId={session.id}
                sessionBatches={sessionBatches}
                mode="history"
                selectedItemIds={EMPTY_SELECTED_IDS}
                pendingItemId={null}
                bulkPending={false}
                onToggleItems={toggleSelection}
                onServeItem={(item) => void handleServeItem(item)}
                onServeItems={(items) => void handleBulkServe(items)}
                onCancelItem={handleOpenCancelItem}
                onMoveItem={handleMoveItem}
                onMoveBatch={handleMoveBatch}
                onViewDetails={setDetailItem}
              />
            )
          })}
        </div>
      )}

      {view === 'active' && selectedEntries.length > 0 ? (
        <div
          role="region"
          aria-label="Thao tác món đã chọn"
          className="fixed bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-1/2 z-30 grid w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 grid-cols-[1fr_auto] items-center gap-x-2 rounded-lg border bg-popover px-2 pb-2 shadow-lg sm:bottom-4 sm:flex sm:flex-wrap sm:gap-2 sm:p-2.5"
        >
          <span className="mr-auto px-1 text-sm font-medium tabular-nums" role="status">
            Đã chọn {selectedEntries.length} món
            {selectedTableCount > 1 && ` ở ${selectedTableCount} bàn`}
          </span>
          {selectedReadyItems.length > 0 ? (
            <Button
              type="button"
              size="sm"
              className="h-11 gap-1.5 max-sm:row-start-2"
              disabled={selectionBusy}
              onClick={() => void handleBulkServe(selectedReadyItems)}
            >
              {isBulkPending ? (
                <CircleNotchIcon className="size-4 animate-spin" />
              ) : (
                <BowlSteamIcon className="size-4" />
              )}
              Xác nhận đã giao ({selectedReadyItems.length})
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn('h-11 gap-1.5', (selectedReadyItems.length > 0 || !selectedSameTab) && 'max-sm:hidden')}
            disabled={selectionBusy || !selectedSameTab}
            title={!selectedSameTab ? 'Chỉ chuyển được các món trong cùng một nhóm' : undefined}
            onClick={handleBulkMove}
          >
            <ArrowsLeftRightIcon className="size-4" />
            Chuyển nhóm ({selectedEntries.length})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn(
              'h-11 gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive',
              selectedReadyItems.length > 0 && 'max-sm:hidden',
              !selectedSameTab && 'max-sm:col-span-2',
            )}
            disabled={selectionBusy}
            onClick={handleOpenBulkCancel}
          >
            <XCircleIcon className="size-4" />
            Huỷ ({selectedEntries.length})
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 max-sm:col-start-2 max-sm:row-start-1"
            disabled={selectionBusy}
            onClick={clearSelection}
          >
            Bỏ chọn
          </Button>
          {selectedReadyItems.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="h-11 sm:hidden"
                  disabled={selectionBusy}
                  aria-label="Thao tác khác với món đã chọn"
                >
                  <DotsThreeVerticalIcon className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {selectedSameTab && (
                  <DropdownMenuItem className="min-h-11" onSelect={handleBulkMove}>
                    Chuyển nhóm ({selectedEntries.length})
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem className="min-h-11 text-destructive" onSelect={handleOpenBulkCancel}>
                  Huỷ {selectedEntries.length} món
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      ) : null}

      <CancelOrderItemDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
        items={cancelTarget?.items ?? null}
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
        open={checkoutTabId !== null}
        tabId={checkoutTabId}
        onOpenChange={(open) => {
          if (!open) setCheckoutTabId(null)
        }}
      />
      <MoveOrderItemsDialog
        open={moveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setMoveTarget(null)
        }}
        target={moveTarget}
        onSuccess={clearSelection}
      />
    </div>
  )
}
