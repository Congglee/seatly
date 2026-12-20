import type {
  GuestMenuResType,
  GuestOpenSessionBodyType,
  GuestPaymentResultType,
  GuestTablePreviewType,
  SessionDetailType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const guestApi = {
  getTablePreview: (token: string) => http.get<GuestTablePreviewType>(`/api/guest/tables/${encodeURIComponent(token)}`),
  openSession: (body: GuestOpenSessionBodyType) => http.post<SessionDetailType>('/api/guest/sessions', body),
  getSession: () => http.get<SessionDetailType>('/api/guest/session'),
  getPaymentResult: () => http.get<GuestPaymentResultType>('/api/guest/payment-result'),
  getMenu: () => http.get<GuestMenuResType>('/api/guest/menu'),
}

export default guestApi
