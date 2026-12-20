import type {
  CreateOrderBatchBodyType,
  KitchenUpdateOrderItemStatusBodyType,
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
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.session })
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
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.session })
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
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenStats })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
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
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.staffOrdersRoot })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.kitchenQueue })
      void queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
    },
  })
}
