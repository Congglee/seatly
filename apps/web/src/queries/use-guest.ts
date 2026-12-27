import { useMutation, useQuery } from '@tanstack/react-query'
import guestApi from '@/apis/guest.api'

export const guestQueryKeys = {
  tablePreview: (token: string) => ['guest', 'table', token] as const,
  tab: ['guest', 'tab'] as const,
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

export const useCreateGuestTabMutation = () => {
  return useMutation({
    mutationFn: ({ token, label }: { token: string; label?: string }) =>
      guestApi.createTab(token, label ? { label } : {}),
  })
}

export const useJoinGuestTabMutation = () => {
  return useMutation({
    mutationFn: ({ token, tabId }: { token: string; tabId: string }) => guestApi.joinTab(token, tabId),
  })
}

export const useGuestTabQuery = () => {
  return useQuery({
    queryKey: guestQueryKeys.tab,
    queryFn: guestApi.getTab,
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
