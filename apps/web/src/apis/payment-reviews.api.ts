import type {
  PaymentReviewListQueryType,
  PaymentReviewListResType,
  ResolvePaymentReviewBodyType,
  ResolvePaymentReviewResType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const paymentReviewsApi = {
  list: (query: Partial<PaymentReviewListQueryType> = {}) => {
    const params = new URLSearchParams()

    if (query.status) params.set('status', query.status)
    if (query.cursor) params.set('cursor', query.cursor)
    if (query.limit) params.set('limit', String(query.limit))

    const search = params.toString()
    return http.get<PaymentReviewListResType>(`/api/payment-reviews${search ? `?${search}` : ''}`)
  },
  resolve: (id: string, body: ResolvePaymentReviewBodyType) =>
    http.post<ResolvePaymentReviewResType>(`/api/payment-reviews/${encodeURIComponent(id)}/resolve`, body),
}

export default paymentReviewsApi
