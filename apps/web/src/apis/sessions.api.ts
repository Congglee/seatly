import type {
  BillTabSummaryType,
  CreateBillTabBodyType,
  MoveSessionTableBodyType,
  RenameBillTabBodyType,
  StaffOpenSessionBodyType,
  StaffSessionDetailType,
  UpdateSessionDisplayNameBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const sessionsApi = {
  open: (body: StaffOpenSessionBodyType) => http.post<StaffSessionDetailType>('/api/sessions', body),
  get: (id: string) => http.get<StaffSessionDetailType>(`/api/sessions/${encodeURIComponent(id)}`),
  updateDisplayName: (id: string, body: UpdateSessionDisplayNameBodyType) =>
    http.patch<StaffSessionDetailType>(`/api/sessions/${encodeURIComponent(id)}/display-name`, body),
  moveTable: (id: string, body: MoveSessionTableBodyType) =>
    http.patch<StaffSessionDetailType>(`/api/sessions/${encodeURIComponent(id)}/table`, body),
  createTab: (sessionId: string, body: CreateBillTabBodyType) =>
    http.post<BillTabSummaryType>(`/api/sessions/${encodeURIComponent(sessionId)}/tabs`, body),
  renameTab: (tabId: string, body: RenameBillTabBodyType) =>
    http.patch<BillTabSummaryType>(`/api/tabs/${encodeURIComponent(tabId)}`, body),
}

export default sessionsApi
