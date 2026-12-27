import type {
  CreateBillTabBodyType,
  GuestMenuResType,
  GuestTabDetailType,
  GuestTabPaymentResultType,
  GuestTablePreviewWithTabsType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const guestApi = {
  getTablePreview: (token: string) =>
    http.get<GuestTablePreviewWithTabsType>(`/api/guest/tables/${encodeURIComponent(token)}`),
  createTab: (token: string, body: CreateBillTabBodyType) =>
    http.post<GuestTabDetailType>(`/api/guest/tables/${encodeURIComponent(token)}/tabs`, body),
  joinTab: (token: string, tabId: string) =>
    http.post<GuestTabDetailType>(
      `/api/guest/tables/${encodeURIComponent(token)}/tabs/${encodeURIComponent(tabId)}/join`,
    ),
  getTab: () => http.get<GuestTabDetailType>('/api/guest/session'),
  getPaymentResult: () => http.get<GuestTabPaymentResultType>('/api/guest/payment-result'),
  getMenu: () => http.get<GuestMenuResType>('/api/guest/menu'),
}

export default guestApi
