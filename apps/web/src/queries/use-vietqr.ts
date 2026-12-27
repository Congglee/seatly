import type { BillTabPaymentQrResType, UpdatePaymentAccountBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import checkoutApi from '@/apis/checkout.api'

export const paymentQrQueryKeys = {
  root: ['payment-qr'] as const,
  guest: ['payment-qr', 'guest'] as const,
  staff: (tabId: string) => ['payment-qr', 'staff', tabId] as const,
  account: ['settings', 'payment-account'] as const,
}

export const useGuestPaymentQrQuery = () => {
  return useQuery({
    queryKey: paymentQrQueryKeys.guest,
    queryFn: checkoutApi.guest.getPaymentQr,
    retry: false,
  })
}

export const useReportGuestPaymentQrTransferMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (qrId: string) => checkoutApi.guest.reportTransfer(qrId),
    onSuccess: (qr) => {
      queryClient.setQueryData<BillTabPaymentQrResType>(paymentQrQueryKeys.guest, (current) =>
        current
          ? {
              ...current,
              qr,
              pendingTransfer: qr.transferReportedAt
                ? {
                    qrId: qr.id,
                    version: qr.version,
                    amountVnd: qr.amountVnd,
                    transferReportedAt: qr.transferReportedAt,
                    invalidatedAt: qr.invalidatedAt,
                  }
                : current.pendingTransfer,
            }
          : current,
      )
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest })
    },
  })
}

export const useTabPaymentQrQuery = (tabId: string | null, enabled = true) => {
  return useQuery({
    queryKey: paymentQrQueryKeys.staff(tabId ?? ''),
    queryFn: () => checkoutApi.staff.getPaymentQr(tabId as string),
    enabled: Boolean(tabId) && enabled,
    retry: false,
  })
}

export const useEnsureTabPaymentQrMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (tabId: string) => checkoutApi.staff.ensurePaymentQr(tabId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
    },
  })
}

export const usePaymentAccountQuery = () => {
  return useQuery({
    queryKey: paymentQrQueryKeys.account,
    queryFn: checkoutApi.account.get,
    retry: false,
  })
}

export const useUpdatePaymentAccountMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: UpdatePaymentAccountBodyType) => checkoutApi.account.update(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.account })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.root })
    },
  })
}
