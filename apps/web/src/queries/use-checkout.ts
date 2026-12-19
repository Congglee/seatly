import type { ConfirmCashPaymentBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import checkoutApi from '@/apis/checkout.api'

export const checkoutQueryKeys = {
  billRoot: ['checkout', 'bill'] as const,
  bill: (sessionId: string) => ['checkout', 'bill', sessionId] as const,
}

const invalidateAfterSessionClose = async (queryClient: ReturnType<typeof useQueryClient>) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['orders'] }),
    queryClient.invalidateQueries({ queryKey: ['service-requests'] }),
    queryClient.invalidateQueries({ queryKey: ['kitchen', 'queue'] }),
    queryClient.invalidateQueries({ queryKey: ['tables'] }),
    queryClient.invalidateQueries({ queryKey: checkoutQueryKeys.billRoot }),
  ])
}

export const useSessionBillQuery = (sessionId: string | null) => {
  return useQuery({
    queryKey: checkoutQueryKeys.bill(sessionId ?? ''),
    queryFn: () => checkoutApi.getBill(sessionId as string),
    enabled: Boolean(sessionId),
    retry: false,
  })
}

export const useConfirmCashPaymentMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ sessionId, body }: { sessionId: string; body: ConfirmCashPaymentBodyType }) =>
      checkoutApi.confirmCashPayment(sessionId, body),
    onSuccess: () => invalidateAfterSessionClose(queryClient),
  })
}

export const useAbandonSessionMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => checkoutApi.abandonSession(sessionId),
    onSuccess: () => invalidateAfterSessionClose(queryClient),
  })
}
