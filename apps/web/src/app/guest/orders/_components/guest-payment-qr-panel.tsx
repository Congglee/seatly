import VietQrCode from '@/components/viet-qr-code'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { useGuestPaymentQrQuery, useReportGuestPaymentQrTransferMutation } from '@/queries/use-vietqr'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

export default function GuestPaymentQrPanel() {
  const paymentQrQuery = useGuestPaymentQrQuery()
  const reportTransferMutation = useReportGuestPaymentQrTransferMutation()
  const [reportingQrId, setReportingQrId] = useState<string | null>(null)

  const qr = paymentQrQuery.data?.qr
  const paymentReference = paymentQrQuery.data?.paymentReference
  const pendingTransfer = paymentQrQuery.data?.pendingTransfer

  if (paymentQrQuery.isLoading || paymentQrQuery.isFetching || paymentQrQuery.isError) {
    return null
  }

  if (!qr) {
    if (!pendingTransfer) {
      return null
    }

    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-3">
        <Card className="border-sky-500/30">
          <CardContent className="p-3.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-sky-700 dark:text-sky-300" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-foreground">Đã báo chuyển khoản cho bill trước</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Bạn đã báo chuyển {formatCurrency(pendingTransfer.amountVnd)} lúc{' '}
                  {formatDateTimeToTimeString(pendingTransfer.transferReportedAt)}. Nhân viên sẽ đối chiếu theo bill
                  hiện tại trước khi xác nhận thanh toán.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const handleReportTransfer = async () => {
    if (reportingQrId || reportTransferMutation.isPending) return

    setReportingQrId(qr.id)

    try {
      await reportTransferMutation.mutateAsync(qr.id)
      toast.success('Đã báo chuyển khoản, đang chờ nhân viên xác nhận')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void paymentQrQuery.refetch()
    } finally {
      setReportingQrId(null)
    }
  }

  const isReporting = reportingQrId === qr.id || reportTransferMutation.isPending

  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-3">
      <Card className="border-primary/30">
        <CardContent className="p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Thanh toán bằng VietQR</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quét mã hoặc chuyển khoản đúng số tiền và nội dung bên dưới.
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                qr.transferReportedAt
                  ? 'shrink-0 border-sky-500/25 bg-sky-500/12 px-1.5 font-medium text-sky-700 dark:text-sky-300'
                  : 'shrink-0 border-amber-500/25 bg-amber-500/12 px-1.5 font-medium text-amber-700 dark:text-amber-300'
              }
            >
              {qr.transferReportedAt ? 'Đã báo chuyển' : 'Chờ chuyển khoản'}
            </Badge>
          </div>

          <div className="mt-3 flex flex-col items-center gap-2.5 text-center">
            <VietQrCode value={qr.payload} size={200} />
            <div className="space-y-0.5">
              <p className="text-xs text-muted-foreground">Số tiền cần thanh toán</p>
              <p className="text-xl font-semibold text-foreground tabular-nums">{formatCurrency(qr.amountVnd)}</p>
              <p className="text-xs text-muted-foreground">
                Nội dung chuyển khoản:{' '}
                <span className="font-mono font-semibold text-foreground">
                  {paymentReference ?? qr.paymentReference}
                </span>
              </p>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Nhân viên sẽ đối chiếu giao dịch và xác nhận thanh toán trước khi đóng phiên.
            </p>
          </div>

          {qr.transferReportedAt ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-xs leading-relaxed text-sky-700 dark:text-sky-300">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Bạn đã báo chuyển khoản lúc {formatDateTimeToTimeString(qr.transferReportedAt)}. Đang chờ nhân viên xác
                nhận.
              </span>
            </div>
          ) : (
            <Button
              type="button"
              className="mt-3 h-10 w-full rounded-xl text-sm font-semibold"
              disabled={isReporting}
              onClick={() => void handleReportTransfer()}
            >
              {isReporting ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Tôi đã chuyển khoản
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
