import type { CloseCashierShiftBodyType, OpenCashierShiftBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import cashierShiftsApi from '@/apis/cashier-shifts.api'

export const cashierShiftQueryKeys = {
  root: ['cashier-shifts'] as const,
  current: ['cashier-shifts', 'current'] as const,
  history: ['cashier-shifts', 'history'] as const,
}

export const useCurrentCashierShiftQuery = () => {
  return useQuery({
    queryKey: cashierShiftQueryKeys.current,
    queryFn: () => cashierShiftsApi.getCurrent(),
    retry: false,
    refetchInterval: 30_000,
  })
}

export const useCashierShiftHistoryQuery = () => {
  return useQuery({
    queryKey: cashierShiftQueryKeys.history,
    queryFn: () => cashierShiftsApi.list(20),
    retry: false,
  })
}

export const useOpenCashierShiftMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: OpenCashierShiftBodyType) => cashierShiftsApi.open(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cashierShiftQueryKeys.root }),
  })
}

export const useCloseCashierShiftMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ shiftId, body }: { shiftId: string; body: CloseCashierShiftBodyType }) =>
      cashierShiftsApi.close(shiftId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cashierShiftQueryKeys.root }),
  })
}
