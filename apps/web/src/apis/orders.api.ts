import type {
  CreateOrderBatchBodyType,
  GuestOrdersResType,
  KitchenQueueResType,
  KitchenStatsType,
  KitchenUpdateOrderItemStatusBodyType,
  OrderBatchType,
  OrderItemType,
  RealtimeTokenResType,
  StaffOrdersQueryType,
  StaffOrdersResType,
  StaffUpdateOrderItemStatusBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const buildStaffOrdersQuery = (query: StaffOrdersQueryType) => {
  const searchParams = new URLSearchParams()

  searchParams.set('view', query.view)

  if (query.sessionId) searchParams.set('sessionId', query.sessionId)
  if (query.tableId) searchParams.set('tableId', query.tableId)
  if (query.from) searchParams.set('from', query.from)
  if (query.to) searchParams.set('to', query.to)

  return searchParams.toString()
}

const ordersApi = {
  guest: {
    list: () => http.get<GuestOrdersResType>('/api/guest/orders'),
    createBatch: (body: CreateOrderBatchBodyType) => http.post<OrderBatchType>('/api/guest/orders', body),
    cancelItem: (itemId: string) =>
      http.post<OrderItemType>(`/api/guest/orders/items/${encodeURIComponent(itemId)}/cancel`),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/guest/realtime/token'),
  },
  staff: {
    list: (query: StaffOrdersQueryType) => http.get<StaffOrdersResType>(`/api/orders?${buildStaffOrdersQuery(query)}`),
    updateItemStatus: (itemId: string, body: StaffUpdateOrderItemStatusBodyType) =>
      http.patch<OrderItemType>(`/api/orders/items/${encodeURIComponent(itemId)}/status`, body),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/realtime/token'),
  },
  kitchen: {
    getQueue: () => http.get<KitchenQueueResType>('/api/kitchen/queue'),
    getStats: () => http.get<KitchenStatsType>('/api/kitchen/stats'),
    updateItemStatus: (itemId: string, body: KitchenUpdateOrderItemStatusBodyType) =>
      http.patch<OrderItemType>(`/api/kitchen/items/${encodeURIComponent(itemId)}/status`, body),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/realtime/token'),
  },
}

export default ordersApi
