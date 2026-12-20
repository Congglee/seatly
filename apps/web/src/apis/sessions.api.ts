import type {
  MoveSessionTableBodyType,
  SessionDetailType,
  StaffOpenSessionBodyType,
  UpdateSessionDisplayNameBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const sessionsApi = {
  open: (body: StaffOpenSessionBodyType) => http.post<SessionDetailType>('/api/sessions', body),
  get: (id: string) => http.get<SessionDetailType>(`/api/sessions/${id}`),
  updateDisplayName: (id: string, body: UpdateSessionDisplayNameBodyType) =>
    http.patch<SessionDetailType>(`/api/sessions/${id}/display-name`, body),
  moveTable: (id: string, body: MoveSessionTableBodyType) =>
    http.patch<SessionDetailType>(`/api/sessions/${id}/table`, body),
}

export default sessionsApi
