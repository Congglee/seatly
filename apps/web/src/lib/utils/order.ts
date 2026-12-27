import type { OrderItemStatus, OrderItemType, StaffTabOrderBatchType, TabOrderBatchType } from '@seatly/shared'
import { format } from 'date-fns'
import type { StaffOrderStatusFilter } from '@/constants/order-item-status'

export const LIVE_ORDER_ITEM_STATUSES: OrderItemStatus[] = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY']

export const IN_PROGRESS_ORDER_ITEM_STATUSES: OrderItemStatus[] = ['PENDING', 'ACCEPTED', 'PREPARING']

export const getDueState = (dueAt: string | Date, now = Date.now()) => {
  const dueAtMs = new Date(dueAt).getTime()
  const diffMs = dueAtMs - now

  if (diffMs < 0) return 'late' as const
  if (diffMs <= 5 * 60_000) return 'soon' as const

  return 'normal' as const
}

export const getDueLabel = (dueAt: string | Date, now = Date.now()) => {
  const dueAtMs = new Date(dueAt).getTime()
  const diffMs = dueAtMs - now
  const dueDate = new Date(dueAtMs)

  if (diffMs < 0) {
    const lateMinutes = Math.max(1, Math.floor(Math.abs(diffMs) / 60_000))

    if (lateMinutes >= 24 * 60) {
      return `Trễ ${Math.floor(lateMinutes / (24 * 60))} ngày`
    }

    if (lateMinutes >= 60) {
      return `Trễ ${Math.floor(lateMinutes / 60)} giờ`
    }

    return `Trễ ${lateMinutes} phút`
  }

  if (diffMs <= 5 * 60_000) {
    const remainingMinutes = Math.max(1, Math.ceil(diffMs / 60_000))

    return `Sắp trễ · còn ${remainingMinutes} phút`
  }

  return `Hạn ${format(dueDate, 'HH:mm')}`
}

export const formatSessionDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes} phút`

  const remainingMinutes = minutes % 60
  const hours = Math.floor(minutes / 60)

  return remainingMinutes > 0 ? `${hours} giờ ${remainingMinutes} phút` : `${hours} giờ`
}

export const getGuestDisplayLabel = (tableName: string, guestDisplayName: string | null) => {
  if (!guestDisplayName) return null

  const trimmedName = guestDisplayName.trim()

  if (!trimmedName || trimmedName === tableName.trim()) return null

  return trimmedName
}

export const getTableTabLabel = (tableName: string | null | undefined, tabLabel: string | null | undefined) => {
  const table = tableName ?? 'Không xác định bàn'
  return tabLabel ? `${table} · ${tabLabel}` : table
}

export const getLatestStatusNote = (item: Pick<OrderItemType, 'status' | 'statusHistory'>) => {
  for (let index = item.statusHistory.length - 1; index >= 0; index -= 1) {
    const entry = item.statusHistory[index]

    if (entry.toStatus === item.status && entry.note) {
      return entry.note
    }
  }

  return null
}

export const getGuestOrdersSummary = (batches: TabOrderBatchType[]) => {
  let itemCount = 0
  let totalAmount = 0

  for (const batch of batches) {
    for (const item of batch.orderItems) {
      if (item.status === 'CANCELLED' || item.status === 'REJECTED') continue

      itemCount += item.quantity
      totalAmount += item.unitPriceVnd * item.quantity
    }
  }

  return { itemCount, totalAmount }
}

export const filterStaffOrderBatches = (
  batches: StaffTabOrderBatchType[],
  filters: { query: string; status: StaffOrderStatusFilter },
) => {
  const normalizedQuery = filters.query.trim().toLowerCase()

  return batches
    .map((batch) => ({
      ...batch,
      orderItems: batch.orderItems.filter((item) => {
        if (filters.status === 'PENDING' && item.status !== 'PENDING') return false
        if (filters.status === 'IN_PROGRESS' && !IN_PROGRESS_ORDER_ITEM_STATUSES.includes(item.status)) {
          return false
        }
        if (filters.status === 'READY' && item.status !== 'READY') return false
        if (filters.status === 'SERVED' && item.status !== 'SERVED') return false
        if (filters.status === 'CLOSED' && item.status !== 'CANCELLED' && item.status !== 'REJECTED') {
          return false
        }

        if (!normalizedQuery) return true

        return [batch.session.tableName, batch.session.guestDisplayName ?? '', item.tab.label, item.nameSnapshot].some(
          (value) => value.toLowerCase().includes(normalizedQuery),
        )
      }),
    }))
    .filter((batch) => batch.orderItems.length > 0)
}

export const countStaffOrderItemsByStatus = (batches: StaffTabOrderBatchType[]) => {
  const counts: Record<OrderItemStatus, number> = {
    PENDING: 0,
    ACCEPTED: 0,
    PREPARING: 0,
    READY: 0,
    SERVED: 0,
    REJECTED: 0,
    CANCELLED: 0,
  }

  for (const batch of batches) {
    for (const item of batch.orderItems) {
      counts[item.status] += 1
    }
  }

  return counts
}
