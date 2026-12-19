import type {
  ConfirmPaymentBodyType,
  PaymentAccountResType,
  PaymentQrResType,
  PaymentQrType,
  SessionBillType,
  SessionCloseResultType,
  UpdatePaymentAccountBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const checkoutApi = {
  getBill: (sessionId: string) => http.get<SessionBillType>(`/api/sessions/${encodeURIComponent(sessionId)}/bill`),
  confirmPayment: (sessionId: string, body: ConfirmPaymentBodyType) =>
    http.post<SessionCloseResultType>(`/api/sessions/${encodeURIComponent(sessionId)}/payment`, body),
  abandonSession: (sessionId: string) =>
    http.post<SessionCloseResultType>(`/api/sessions/${encodeURIComponent(sessionId)}/abandon`),
  staff: {
    getPaymentQr: (sessionId: string) =>
      http.get<PaymentQrResType>(`/api/sessions/${encodeURIComponent(sessionId)}/payment-qr`),
    ensurePaymentQr: (sessionId: string) =>
      http.post<PaymentQrResType>(`/api/sessions/${encodeURIComponent(sessionId)}/payment-qr`),
  },
  guest: {
    getPaymentQr: () => http.get<PaymentQrResType>('/api/guest/payment-qr'),
    reportTransfer: (qrId: string) =>
      http.post<PaymentQrType>(`/api/guest/payment-qr/${encodeURIComponent(qrId)}/report-transfer`),
  },
  account: {
    get: () => http.get<PaymentAccountResType>('/api/settings/payment-account'),
    update: (body: UpdatePaymentAccountBodyType) =>
      http.put<PaymentAccountResType>('/api/settings/payment-account', body),
  },
}

export default checkoutApi
