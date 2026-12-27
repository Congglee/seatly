import type {
  CreateOrderBatchBodyType,
  GuestTabOrdersResType,
  KitchenStatsType,
  KitchenTabQueueResType,
  KitchenUpdateOrderItemStatusBodyType,
  MoveOrderItemsBodyType,
  MoveOrderItemsResType,
  RealtimeTokenResType,
  StaffOrdersQueryType,
  StaffTabOrdersResType,
  StaffUpdateOrderItemStatusBodyType,
  TabOrderBatchType,
  TabOrderItemType,
} from '@seatly/shared'
import { http } from '@/lib/http'

export interface BulkItemStatusError {
  itemId: string
  error: unknown
}

export interface BulkItemStatusResult {
  updatedIds: string[]
  failed: BulkItemStatusError[]
}

const BULK_STATUS_CONCURRENCY = 5

const runBulkStatusUpdates = async (
  itemIds: string[],
  updateItem: (itemId: string) => Promise<TabOrderItemType>,
): Promise<BulkItemStatusResult> => {
  const updatedIds: string[] = []
  const failed: BulkItemStatusError[] = []

  for (let index = 0; index < itemIds.length; index += BULK_STATUS_CONCURRENCY) {
    const chunk = itemIds.slice(index, index + BULK_STATUS_CONCURRENCY)
    const results = await Promise.allSettled(chunk.map((itemId) => updateItem(itemId)))

    results.forEach((result, resultIndex) => {
      const itemId = chunk[resultIndex]

      if (result.status === 'fulfilled') {
        updatedIds.push(itemId)
      } else {
        failed.push({ itemId, error: result.reason })
      }
    })
  }

  return { updatedIds, failed }
}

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
    list: () => http.get<GuestTabOrdersResType>('/api/guest/orders'),
    createBatch: (body: CreateOrderBatchBodyType) => http.post<TabOrderBatchType>('/api/guest/orders', body),
    cancelItem: (itemId: string) =>
      http.post<TabOrderItemType>(`/api/guest/orders/items/${encodeURIComponent(itemId)}/cancel`),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/guest/realtime/token'),
  },
  staff: {
    list: (query: StaffOrdersQueryType) =>
      http.get<StaffTabOrdersResType>(`/api/orders?${buildStaffOrdersQuery(query)}`),
    updateItemStatus: (itemId: string, body: StaffUpdateOrderItemStatusBodyType) =>
      http.patch<TabOrderItemType>(`/api/orders/items/${encodeURIComponent(itemId)}/status`, body),
    updateItemsStatus: (itemIds: string[], body: StaffUpdateOrderItemStatusBodyType) =>
      runBulkStatusUpdates(itemIds, (itemId) =>
        http.patch<TabOrderItemType>(`/api/orders/items/${encodeURIComponent(itemId)}/status`, body),
      ),
    moveItems: (sourceTabId: string, body: MoveOrderItemsBodyType) =>
      http.post<MoveOrderItemsResType>(`/api/tabs/${encodeURIComponent(sourceTabId)}/items/move`, body),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/realtime/token'),
  },
  kitchen: {
    getQueue: () => http.get<KitchenTabQueueResType>('/api/kitchen/queue'),
    getStats: () => http.get<KitchenStatsType>('/api/kitchen/stats'),
    updateItemStatus: (itemId: string, body: KitchenUpdateOrderItemStatusBodyType) =>
      http.patch<TabOrderItemType>(`/api/kitchen/items/${encodeURIComponent(itemId)}/status`, body),
    updateItemsStatus: (itemIds: string[], body: KitchenUpdateOrderItemStatusBodyType) =>
      runBulkStatusUpdates(itemIds, (itemId) =>
        http.patch<TabOrderItemType>(`/api/kitchen/items/${encodeURIComponent(itemId)}/status`, body),
      ),
    getRealtimeToken: () => http.post<RealtimeTokenResType>('/api/realtime/token'),
  },
}

export default ordersApi
