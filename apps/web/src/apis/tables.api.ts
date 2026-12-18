import type { CreateTableBodyType, StaffTableType, TablesResType, UpdateTableBodyType } from '@seatly/shared'
import { http } from '@/lib/http'

const tablesApi = {
  list: () => http.get<TablesResType>('/api/tables'),
  get: (id: string) => http.get<StaffTableType>(`/api/tables/${id}`),
  create: (body: CreateTableBodyType) => http.post<StaffTableType>('/api/tables', body),
  update: (id: string, body: UpdateTableBodyType) => http.patch<StaffTableType>(`/api/tables/${id}`, body),
}

export default tablesApi
