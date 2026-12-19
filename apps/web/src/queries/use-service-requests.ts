import type { CreateServiceRequestBodyType, StaffUpdateServiceRequestStatusBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import serviceRequestsApi from '@/apis/service-requests.api'

export const serviceRequestQueryKeys = {
  guest: ['guest', 'service-requests'] as const,
  staffRoot: ['service-requests'] as const,
  staff: ['service-requests', 'staff'] as const,
}

export const useGuestServiceRequestsQuery = () => {
  return useQuery({
    queryKey: serviceRequestQueryKeys.guest,
    queryFn: async () => (await serviceRequestsApi.guest.list()).requests,
    retry: false,
  })
}

export const useCreateGuestServiceRequestMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: CreateServiceRequestBodyType) => serviceRequestsApi.guest.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.guest })
    },
  })
}

export const useCancelGuestServiceRequestMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (requestId: string) => serviceRequestsApi.guest.cancel(requestId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.guest })
    },
  })
}

export const useStaffServiceRequestsQuery = () => {
  return useQuery({
    queryKey: serviceRequestQueryKeys.staff,
    queryFn: async () => (await serviceRequestsApi.staff.list()).requests,
  })
}

export const useUpdateStaffServiceRequestStatusMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ requestId, body }: { requestId: string; body: StaffUpdateServiceRequestStatusBodyType }) =>
      serviceRequestsApi.staff.updateStatus(requestId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: serviceRequestQueryKeys.staffRoot })
    },
  })
}
