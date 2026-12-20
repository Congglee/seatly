import type {
  CashierShiftType,
  CloseCashierShiftBodyType,
  CurrentCashierShiftResType,
  ListCashierShiftsResType,
  OpenCashierShiftBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const cashierShiftsApi = {
  getCurrent: () => http.get<CurrentCashierShiftResType>('/api/cashier-shifts/current'),
  list: (limit = 20) => http.get<ListCashierShiftsResType>(`/api/cashier-shifts?limit=${limit}`),
  open: (body: OpenCashierShiftBodyType) => http.post<CashierShiftType>('/api/cashier-shifts/open', body),
  close: (shiftId: string, body: CloseCashierShiftBodyType) =>
    http.post<CashierShiftType>(`/api/cashier-shifts/${encodeURIComponent(shiftId)}/close`, body),
}

export default cashierShiftsApi
