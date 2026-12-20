import type {
  CreateStaffAccountBodyType,
  StaffAccountType,
  StaffAccountsResType,
  UpdateStaffAccountBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const accountsApi = {
  list: () => http.get<StaffAccountsResType>('/api/accounts'),
  create: (body: CreateStaffAccountBodyType) => http.post<StaffAccountType>('/api/accounts', body),
  update: (id: string, body: UpdateStaffAccountBodyType) =>
    http.patch<StaffAccountType>(`/api/accounts/${encodeURIComponent(id)}`, body),
}

export default accountsApi
