import { useMutation, useQuery } from '@tanstack/react-query'
import guestApi from '@/apis/guest.api'

export const guestQueryKeys = {
  tablePreview: (token: string) => ['guest', 'table', token] as const,
  session: ['guest', 'session'] as const,
  menu: ['guest', 'menu'] as const,
  paymentResult: ['guest', 'payment-result'] as const,
}

export const useGuestTablePreviewQuery = (token: string) => {
  return useQuery({
    queryKey: guestQueryKeys.tablePreview(token),
    queryFn: () => guestApi.getTablePreview(token),
    enabled: Boolean(token),
    retry: false,
  })
}

export const useOpenGuestSessionMutation = () => {
  return useMutation({
    mutationFn: guestApi.openSession,
  })
}

export const useGuestSessionQuery = () => {
  return useQuery({
    queryKey: guestQueryKeys.session,
    queryFn: guestApi.getSession,
    retry: false,
  })
}

export const useGuestMenuQuery = () => {
  return useQuery({
    queryKey: guestQueryKeys.menu,
    queryFn: guestApi.getMenu,
    retry: false,
  })
}

export const useGuestPaymentResultQuery = (enabled: boolean) => {
  return useQuery({
    queryKey: guestQueryKeys.paymentResult,
    queryFn: guestApi.getPaymentResult,
    enabled,
    retry: false,
  })
}
