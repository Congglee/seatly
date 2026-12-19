import type { PaymentQrResType, UpdatePaymentAccountBodyType } from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import checkoutApi from '@/apis/checkout.api'

export const paymentQrQueryKeys = {
  root: ['payment-qr'] as const,
  guest: ['payment-qr', 'guest'] as const,
  staff: (sessionId: string) => ['payment-qr', 'staff', sessionId] as const,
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
      queryClient.setQueryData<PaymentQrResType>(paymentQrQueryKeys.guest, (current) =>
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

export const useSessionPaymentQrQuery = (sessionId: string | null, enabled = true) => {
  return useQuery({
    queryKey: paymentQrQueryKeys.staff(sessionId ?? ''),
    queryFn: () => checkoutApi.staff.getPaymentQr(sessionId as string),
    enabled: Boolean(sessionId) && enabled,
    retry: false,
  })
}

export const useEnsureSessionPaymentQrMutation = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (sessionId: string) => checkoutApi.staff.ensurePaymentQr(sessionId),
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
