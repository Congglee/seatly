import type {
  CreateServiceRequestBodyType,
  GuestTabServiceRequestsResType,
  ServiceRequestEntityType,
  StaffServiceRequestType,
  StaffServiceRequestsResType,
  StaffUpdateServiceRequestStatusBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const serviceRequestsApi = {
  guest: {
    list: () => http.get<GuestTabServiceRequestsResType>('/api/guest/service-requests'),
    create: (body: CreateServiceRequestBodyType) =>
      http.post<ServiceRequestEntityType>('/api/guest/service-requests', body),
    cancel: (requestId: string) =>
      http.post<ServiceRequestEntityType>(`/api/guest/service-requests/${encodeURIComponent(requestId)}/cancel`),
  },
  staff: {
    list: () => http.get<StaffServiceRequestsResType>('/api/service-requests'),
    updateStatus: (requestId: string, body: StaffUpdateServiceRequestStatusBodyType) =>
      http.patch<StaffServiceRequestType>(`/api/service-requests/${encodeURIComponent(requestId)}/status`, body),
  },
}

export default serviceRequestsApi
