import type {
  BillTabBillType,
  BillTabCloseResultType,
  BillTabPaymentQrResType,
  BillTabPaymentQrType,
  ConfirmPaymentBodyType,
  PaymentAccountResType,
  UpdatePaymentAccountBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const checkoutApi = {
  getBill: (tabId: string) => http.get<BillTabBillType>(`/api/tabs/${encodeURIComponent(tabId)}/bill`),
  confirmPayment: (tabId: string, body: ConfirmPaymentBodyType) =>
    http.post<BillTabCloseResultType>(`/api/tabs/${encodeURIComponent(tabId)}/payment`, body),
  abandonTab: (tabId: string) => http.post<BillTabCloseResultType>(`/api/tabs/${encodeURIComponent(tabId)}/abandon`),
  staff: {
    getPaymentQr: (tabId: string) =>
      http.get<BillTabPaymentQrResType>(`/api/tabs/${encodeURIComponent(tabId)}/payment-qr`),
    ensurePaymentQr: (tabId: string) =>
      http.post<BillTabPaymentQrResType>(`/api/tabs/${encodeURIComponent(tabId)}/payment-qr`),
  },
  guest: {
    getPaymentQr: () => http.get<BillTabPaymentQrResType>('/api/guest/payment-qr'),
    reportTransfer: (qrId: string) =>
      http.post<BillTabPaymentQrType>(`/api/guest/payment-qr/${encodeURIComponent(qrId)}/report-transfer`),
  },
  account: {
    get: () => http.get<PaymentAccountResType>('/api/settings/payment-account'),
    update: (body: UpdatePaymentAccountBodyType) =>
      http.put<PaymentAccountResType>('/api/settings/payment-account', body),
  },
}

export default checkoutApi
