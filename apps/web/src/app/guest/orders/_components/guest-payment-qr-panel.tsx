import VietQrCode from '@/components/viet-qr-code'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import { useGuestPaymentQrQuery, useReportGuestPaymentQrTransferMutation } from '@/queries/use-vietqr'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { ShieldWarningIcon } from '@phosphor-icons/react/dist/csr/ShieldWarning'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useState } from 'react'
import { toast } from 'sonner'

export default function GuestPaymentQrPanel() {
  const paymentQrQuery = useGuestPaymentQrQuery()
  const reportTransferMutation = useReportGuestPaymentQrTransferMutation()
  const [reportingQrId, setReportingQrId] = useState<string | null>(null)

  if (paymentQrQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-3">
        <Card role="status" aria-live="polite" aria-busy="true">
          <CardContent className="p-3.5">
            <span className="sr-only">Đang tải thông tin thanh toán...</span>
            <div className="space-y-2" aria-hidden="true">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-full max-w-xs" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (paymentQrQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-3">
        <Card className="border-destructive/30">
          <CardContent className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 flex-1 items-start gap-2.5" role="alert">
              <WarningCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              <p className="text-sm leading-snug font-medium text-foreground">
                {getApiErrorMessage(paymentQrQuery.error)}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 shrink-0 gap-1.5 self-start"
              disabled={paymentQrQuery.isFetching}
              onClick={() => void paymentQrQuery.refetch()}
            >
              {paymentQrQuery.isFetching ? (
                <CircleNotchIcon className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowsClockwiseIcon className="size-3.5" aria-hidden="true" />
              )}
              Thử lại
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const qr = paymentQrQuery.data?.qr
  const paymentReference = paymentQrQuery.data?.paymentReference
  const pendingTransfer = paymentQrQuery.data?.pendingTransfer
  const settlementStatus = paymentQrQuery.data?.settlementStatus ?? 'UNCONFIRMED'

  if (settlementStatus === 'WAITING_SERVICE' || settlementStatus === 'REVIEW' || settlementStatus === 'PAID') {
    const content =
      settlementStatus === 'PAID'
        ? {
            title: 'Đã nhận thanh toán',
            description: 'Quán đã xác nhận thanh toán cho nhóm của bạn.',
            icon: CheckCircleIcon,
            className: 'border-status-success-border bg-status-success-surface/50',
            iconClassName: 'text-status-success',
          }
        : settlementStatus === 'WAITING_SERVICE'
          ? {
              title: 'Đã nhận thanh toán, đang chờ giao đủ món',
              description:
                'Quán đã ghi nhận khoản chuyển khoản cho nhóm này. Bạn không cần chuyển thêm. Nhóm sẽ tự đóng sau khi nhân viên giao đủ các món còn lại.',
              icon: ClockIcon,
              className: 'border-status-success-border bg-status-success-surface/50',
              iconClassName: 'text-status-success',
            }
          : {
              title: 'Quán đang kiểm tra thanh toán',
              description:
                'Có giao dịch chuyển khoản cần đối chiếu cho nhóm này. Vui lòng không chuyển thêm — chủ quán sẽ kiểm tra và cập nhật kết quả.',
              icon: ShieldWarningIcon,
              className: 'border-status-warning-border bg-status-warning-surface/50',
              iconClassName: 'text-status-warning',
            }
    const StatusIcon = content.icon

    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-3">
        <Card className={content.className}>
          <CardContent className="p-3.5">
            <div className="flex items-start gap-2.5">
              <StatusIcon className={`mt-0.5 size-4 shrink-0 ${content.iconClassName}`} aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-foreground">{content.title}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">{content.description}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!qr) {
    if (!pendingTransfer) {
      return (
        <div className="mx-auto w-full max-w-lg px-4 pb-2">
          <p className="flex items-center gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <QrCodeIcon className="size-3.5 shrink-0" aria-hidden="true" />
            Chưa có mã thanh toán
          </p>
        </div>
      )
    }

    return (
      <div className="mx-auto w-full max-w-lg px-4 pb-3">
        <Card className="border-status-info-border">
          <CardContent className="p-3.5">
            <div className="flex items-start gap-2.5">
              <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-status-info" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-foreground">Đã báo chuyển khoản cho hóa đơn trước</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Bạn đã báo chuyển {formatCurrency(pendingTransfer.amountVnd)} lúc{' '}
                  {formatDateTimeToTimeString(pendingTransfer.transferReportedAt)}. Vui lòng không chuyển thêm cho tới
                  khi nhân viên đối chiếu theo hóa đơn hiện tại và xác nhận thanh toán.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const handleReportTransfer = async () => {
    if (!qr || qr.transferReportedAt || reportingQrId || reportTransferMutation.isPending) return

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
            <Badge variant={qr.transferReportedAt ? 'info' : 'warning'} className="shrink-0 px-1.5 font-medium">
              {qr.transferReportedAt ? 'Đã báo chuyển' : 'Chờ chuyển khoản'}
            </Badge>
          </div>

          <div className="mt-3 flex flex-col items-center gap-2.5 text-center">
            <VietQrCode value={qr.payload} size={260} />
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
              Quán sẽ đối chiếu giao dịch và xác nhận thanh toán cho nhóm này. Nếu còn món chưa giao, nhóm sẽ tiếp tục
              mở cho tới khi giao đủ.
            </p>
          </div>

          {qr.transferReportedAt ? (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-status-info-border bg-status-info-surface px-3 py-2 text-xs leading-relaxed text-status-info">
              <CheckCircleIcon className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>
                Bạn đã báo chuyển khoản lúc {formatDateTimeToTimeString(qr.transferReportedAt)}. Đang chờ nhân viên xác
                nhận. Vui lòng không chuyển thêm.
              </span>
            </div>
          ) : (
            <Button
              type="button"
              className="mt-3 h-11 w-full rounded-xl text-sm font-semibold"
              disabled={isReporting}
              onClick={() => void handleReportTransfer()}
            >
              {isReporting ? (
                <CircleNotchIcon className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircleIcon className="size-4" aria-hidden="true" />
              )}
              Tôi đã chuyển khoản
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
