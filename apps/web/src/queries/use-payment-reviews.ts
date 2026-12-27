import type { ResolvePaymentReviewBodyType } from '@seatly/shared'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import paymentReviewsApi from '@/apis/payment-reviews.api'

export const paymentReviewQueryKeys = {
  root: ['payment-reviews'] as const,
  list: ['payment-reviews', 'list'] as const,
}

const invalidatePaymentData = async (queryClient: ReturnType<typeof useQueryClient>) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root }),
    queryClient.invalidateQueries({ queryKey: ['checkout', 'bill'] }),
    queryClient.invalidateQueries({ queryKey: ['payment-qr'] }),
    queryClient.invalidateQueries({ queryKey: ['orders'] }),
    queryClient.invalidateQueries({ queryKey: ['kitchen', 'queue'] }),
    queryClient.invalidateQueries({ queryKey: ['tables'] }),
    queryClient.invalidateQueries({ queryKey: ['sessions'] }),
    queryClient.invalidateQueries({ queryKey: ['service-requests'] }),
    queryClient.invalidateQueries({ queryKey: ['reconciliation'] }),
  ])
}

export const usePaymentReviewsQuery = () => {
  return useInfiniteQuery({
    queryKey: paymentReviewQueryKeys.list,
    queryFn: ({ pageParam }) =>
      paymentReviewsApi.list({
        status: 'REVIEW',
        limit: 20,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    retry: false,
  })
}

export const useResolvePaymentReviewMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ reviewId, body }: { reviewId: string; body: ResolvePaymentReviewBodyType }) =>
      paymentReviewsApi.resolve(reviewId, body),
    onSuccess: () => invalidatePaymentData(queryClient),
  })
}
