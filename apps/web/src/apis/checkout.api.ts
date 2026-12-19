import type { ConfirmCashPaymentBodyType, SessionBillType, SessionCloseResultType } from '@seatly/shared'
import { http } from '@/lib/http'

const checkoutApi = {
  getBill: (sessionId: string) => http.get<SessionBillType>(`/api/sessions/${encodeURIComponent(sessionId)}/bill`),
  confirmCashPayment: (sessionId: string, body: ConfirmCashPaymentBodyType) =>
    http.post<SessionCloseResultType>(`/api/sessions/${encodeURIComponent(sessionId)}/payment`, body),
  abandonSession: (sessionId: string) =>
    http.post<SessionCloseResultType>(`/api/sessions/${encodeURIComponent(sessionId)}/abandon`),
}

export default checkoutApi
