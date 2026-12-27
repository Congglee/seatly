import type { ConfirmPaymentBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import checkoutApi from '@/apis/checkout.api'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'

export const checkoutQueryKeys = {
  billRoot: ['checkout', 'bill'] as const,
  bill: (tabId: string) => ['checkout', 'bill', tabId] as const,
}

const invalidateAfterTabClose = async (queryClient: ReturnType<typeof useQueryClient>) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['orders'] }),
    queryClient.invalidateQueries({ queryKey: ['service-requests'] }),
    queryClient.invalidateQueries({ queryKey: ['kitchen', 'queue'] }),
    queryClient.invalidateQueries({ queryKey: ['tables'] }),
    queryClient.invalidateQueries({ queryKey: ['sessions'] }),
    queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot }),
    queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root }),
  ])
}

export const useTabBillQuery = (tabId: string | null) => {
  return useQuery({
    queryKey: checkoutQueryKeys.bill(tabId ?? ''),
    queryFn: () => checkoutApi.getBill(tabId as string),
    enabled: Boolean(tabId),
    retry: false,
  })
}

export const useConfirmPaymentMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ tabId, body }: { tabId: string; body: ConfirmPaymentBodyType }) =>
      checkoutApi.confirmPayment(tabId, body),
    onSuccess: () => invalidateAfterTabClose(queryClient),
  })
}

export const useAbandonTabMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (tabId: string) => checkoutApi.abandonTab(tabId),
    onSuccess: () => invalidateAfterTabClose(queryClient),
  })
}
