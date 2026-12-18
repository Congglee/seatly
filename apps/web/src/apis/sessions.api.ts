import type { StaffOpenSessionBodyType, SessionDetailType, UpdateSessionDisplayNameBodyType } from '@seatly/shared'
import { http } from '@/lib/http'

const sessionsApi = {
  open: (body: StaffOpenSessionBodyType) => http.post<SessionDetailType>('/api/sessions', body),
  get: (id: string) => http.get<SessionDetailType>(`/api/sessions/${id}`),
  updateDisplayName: (id: string, body: UpdateSessionDisplayNameBodyType) =>
    http.patch<SessionDetailType>(`/api/sessions/${id}/display-name`, body),
}

export default sessionsApi
