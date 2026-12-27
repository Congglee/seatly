import type {
  CreateOrderBatchBodyType,
  KitchenUpdateOrderItemStatusBodyType,
  MoveOrderItemsBodyType,
  StaffOrdersQueryType,
  StaffUpdateOrderItemStatusBodyType,
} from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import ordersApi from '@/apis/orders.api'
import { guestQueryKeys } from '@/queries/use-guest'
import { checkoutQueryKeys } from '@/queries/use-checkout'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'

export const orderQueryKeys = {
  guestOrders: ['guest', 'orders'] as const,
  kitchenQueue: ['kitchen', 'queue'] as const,
  kitchenStats: ['kitchen', 'stats'] as const,
  staffOrders: (query: StaffOrdersQueryType) => ['orders', 'list', query] as const,
  staffOrdersRoot: ['orders'] as const,
}

const invalidateKitchenOrderViews = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
  void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenStats })
  void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
  void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
  void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
  void queryClient.invalidateQueries({ queryKey: ['sessions'] })
  void queryClient.invalidateQueries({ queryKey: ['tables'] })
}

const invalidateStaffOrderViews = (queryClient: ReturnType<typeof useQueryClient>) => {
  void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
  void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
  void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
  void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
  void queryClient.invalidateQueries({ queryKey: ['sessions'] })
  void queryClient.invalidateQueries({ queryKey: ['tables'] })
}

export const useGuestOrdersQuery = () => {
  return useQuery({
    queryKey: orderQueryKeys.guestOrders,
    queryFn: ordersApi.guest.list,
    retry: false,
  })
}

export const useCreateGuestOrderBatchMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: CreateOrderBatchBodyType) => ordersApi.guest.createBatch(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.guestOrders })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest })
    },
  })
}

export const useCancelGuestOrderItemMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (itemId: string) => ordersApi.guest.cancelItem(itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.guestOrders })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest })
    },
  })
}

export const useKitchenQueueQuery = () => {
  return useQuery({
    queryKey: orderQueryKeys.kitchenQueue,
    queryFn: ordersApi.kitchen.getQueue,
  })
}

export const useKitchenStatsQuery = () => {
  return useQuery({
    queryKey: orderQueryKeys.kitchenStats,
    queryFn: ordersApi.kitchen.getStats,
  })
}

export const useUpdateKitchenItemStatusMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: KitchenUpdateOrderItemStatusBodyType }) =>
      ordersApi.kitchen.updateItemStatus(itemId, body),
    onSuccess: () => {
      invalidateKitchenOrderViews(queryClient)
    },
  })
}

export const useBulkUpdateKitchenItemStatusMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ itemIds, body }: { itemIds: string[]; body: KitchenUpdateOrderItemStatusBodyType }) =>
      ordersApi.kitchen.updateItemsStatus(itemIds, body),
    onSuccess: () => {
      invalidateKitchenOrderViews(queryClient)
    },
  })
}

export const useStaffOrdersQuery = (query: StaffOrdersQueryType) => {
  return useQuery({
    queryKey: orderQueryKeys.staffOrders(query),
    queryFn: () => ordersApi.staff.list(query),
  })
}

export const useUpdateStaffItemStatusMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: StaffUpdateOrderItemStatusBodyType }) =>
      ordersApi.staff.updateItemStatus(itemId, body),
    onSuccess: () => {
      invalidateStaffOrderViews(queryClient)
    },
  })
}

export const useBulkUpdateStaffItemStatusMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ itemIds, body }: { itemIds: string[]; body: StaffUpdateOrderItemStatusBodyType }) =>
      ordersApi.staff.updateItemsStatus(itemIds, body),
    onSuccess: () => {
      invalidateStaffOrderViews(queryClient)
    },
  })
}

export const useMoveOrderItemsMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ sourceTabId, body }: { sourceTabId: string; body: MoveOrderItemsBodyType }) =>
      ordersApi.staff.moveItems(sourceTabId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
      void queryClient.invalidateQueries({ queryKey: ['sessions'] })
      void queryClient.invalidateQueries({ queryKey: ['service-requests'] })
    },
  })
}
