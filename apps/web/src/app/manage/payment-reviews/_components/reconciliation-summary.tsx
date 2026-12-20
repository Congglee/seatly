import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatCurrency } from '@/lib/utils/currency'
import type { ReconciliationSummaryType } from '@seatly/shared'
import { AlertCircle, CheckCircle2, Clock3, Landmark, QrCode, RefreshCw, Wallet } from 'lucide-react'

interface ReconciliationSummaryProps {
  summary: ReconciliationSummaryType | undefined
  isLoading: boolean
  error: unknown | null
  onRetry: () => void
}

const formatSignedCurrency = (value: number) => {
  if (value > 0) return `+${formatCurrency(value)}`
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`
  return formatCurrency(0)
}

export default function ReconciliationSummary({ summary, isLoading, error, onRetry }: ReconciliationSummaryProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không thể tải tổng hợp đối soát</AlertTitle>
        <AlertDescription>{getApiErrorMessage(error)}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw data-icon="inline-start" />
            Thử lại
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  if (!summary) return null

  const { payments, pending } = summary
  const differenceTone =
    payments.differenceVnd === 0
      ? 'text-muted-foreground'
      : payments.differenceVnd > 0
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-rose-700 dark:text-rose-300'

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card className="shadow-sm">
        <CardContent className="space-y-2 p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Wallet className="size-3.5" />
            Thực nhận trong kỳ
          </p>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {formatCurrency(payments.amountReceivedVnd)}
          </p>
          <p className="text-xs text-muted-foreground">
            Phải thu {formatCurrency(payments.amountDueVnd)} · Chênh lệch{' '}
            <span className={differenceTone}>{formatSignedCurrency(payments.differenceVnd)}</span>
          </p>
          <p className="text-xs text-muted-foreground tabular-nums">
            {payments.paymentCount.toLocaleString('vi-VN')} phiên đã xác nhận thanh toán
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardContent className="space-y-3 p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <CheckCircle2 className="size-3.5" />
            Kết quả đối soát
          </p>
          <dl className="grid grid-cols-3 gap-2">
            <div>
              <dt className="text-[11px] text-muted-foreground">Thu đủ</dt>
              <dd className="text-lg font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                {payments.exactCount.toLocaleString('vi-VN')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Thu thiếu</dt>
              <dd className="text-lg font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                {payments.underpaidCount.toLocaleString('vi-VN')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Thu thừa</dt>
              <dd className="text-lg font-semibold text-rose-700 tabular-nums dark:text-rose-300">
                {payments.overpaidCount.toLocaleString('vi-VN')}
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tính trên các khoản đã xác nhận trong kỳ; khoản đang chờ chưa tính vào doanh thu.
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardContent className="space-y-2 p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Landmark className="size-3.5" />
            Phương thức &amp; nguồn xác nhận
          </p>
          <p className="text-sm font-medium tabular-nums">
            Tiền mặt: {formatCurrency(payments.cashReceivedVnd)}
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              · {payments.cashCount.toLocaleString('vi-VN')} giao dịch
            </span>
          </p>
          <p className="text-sm font-medium tabular-nums">
            Chuyển khoản: {formatCurrency(payments.transferReceivedVnd)}
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              · {payments.transferCount.toLocaleString('vi-VN')} giao dịch
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            Thủ công {payments.manualCount.toLocaleString('vi-VN')} · SePay tự động{' '}
            {payments.sepayCount.toLocaleString('vi-VN')}
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardContent className="space-y-2 p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Clock3 className="size-3.5" />
            Đang chờ xử lý
          </p>
          <p className="text-[11px] text-muted-foreground">Tính đến hiện tại, không phụ thuộc khoảng ngày.</p>
          <dl className="space-y-1.5 text-xs">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-violet-700 dark:text-violet-300">Chờ giao món</dt>
              <dd className="text-right tabular-nums">
                <span className="font-semibold">{pending.waitingServiceCount.toLocaleString('vi-VN')}</span>
                <span className="ml-1.5 text-muted-foreground">
                  · {formatCurrency(pending.waitingServiceAmountVnd)}
                </span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-amber-700 dark:text-amber-300">Cần kiểm tra</dt>
              <dd className="text-right tabular-nums">
                <span className="font-semibold">{pending.reviewCount.toLocaleString('vi-VN')}</span>
                <span className="ml-1.5 text-muted-foreground">· {formatCurrency(pending.reviewAmountVnd)}</span>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="flex items-center gap-1 text-sky-700 dark:text-sky-300">
                <QrCode className="size-3.5" />
                QR chờ thanh toán
              </dt>
              <dd className="text-right tabular-nums">
                <span className="font-semibold">{pending.pendingQrCount.toLocaleString('vi-VN')}</span>
                <span className="ml-1.5 text-muted-foreground">· {formatCurrency(pending.pendingQrAmountVnd)}</span>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
