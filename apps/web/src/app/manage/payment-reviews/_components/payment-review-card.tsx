import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { paymentReviewReasonLabels } from '@/lib/utils/reconciliation'
import { cn } from '@/lib/utils'
import type { PaymentReviewItemType } from '@seatly/shared'
import { BankIcon } from '@phosphor-icons/react/dist/csr/Bank'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'

interface PaymentReviewCardProps {
  item: PaymentReviewItemType
  disabled: boolean
  highlighted?: boolean
  onResolve: (item: PaymentReviewItemType, action: 'APPLY' | 'DISMISS') => void
}

const formatReviewAmount = (value: string) => {
  const amount = Number(value)

  if (Number.isSafeInteger(amount)) {
    return formatCurrency(amount)
  }

  return `${value} ₫`
}

const getDifferenceLabel = (item: PaymentReviewItemType) => {
  if (item.billAmountDueVnd === null) return null

  const received = Number(item.amountVnd)

  if (!Number.isSafeInteger(received)) return null

  const difference = received - item.billAmountDueVnd

  if (difference === 0) return 'Khớp số phải thu'
  if (difference > 0) return `Thừa ${formatCurrency(difference)} so với số phải thu`

  return `Thiếu ${formatCurrency(Math.abs(difference))} so với số phải thu`
}

export default function PaymentReviewCard({ item, disabled, highlighted = false, onResolve }: PaymentReviewCardProps) {
  const canApply = Boolean(
    item.accountMatched &&
    item.sessionId &&
    item.sessionStatus === 'OPEN' &&
    item.billVersion &&
    item.billAmountDueVnd !== null,
  )
  const differenceLabel = getDifferenceLabel(item)
  const reasonLabel = item.reasonCode
    ? (paymentReviewReasonLabels[item.reasonCode] ?? item.reasonCode)
    : 'Cần kiểm tra thủ công'

  return (
    <Card
      id={`payment-review-${item.id}`}
      className={cn(
        'scroll-mt-20 overflow-hidden',
        highlighted && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
      )}
    >
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold wrap-anywhere">
              {item.tableName ?? 'Không xác định bàn'}
              {item.tabLabel ? ` · ${item.tabLabel}` : ''}
            </h2>
            <Badge variant="danger" className="h-auto max-w-full py-1 font-medium whitespace-normal">
              <WarningCircleIcon className="mr-1 size-3" aria-hidden="true" />
              {reasonLabel}
            </Badge>
            {item.transferCode ? (
              <span className="font-mono text-xs font-semibold text-muted-foreground">{item.transferCode}</span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Nhận lúc {formatDateTimeToShortLocaleString(item.receivedAt)} · Giao dịch lúc{' '}
            {formatDateTimeToShortLocaleString(item.occurredAt)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Số tiền chuyển</p>
          <p className="text-lg font-semibold text-foreground tabular-nums">{formatReviewAmount(item.amountVnd)}</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <BankIcon className="size-3.5" />
              Tài khoản nhận tiền
            </p>
            <p className="text-sm font-medium">
              {item.gateway} · ****{item.accountLast4}
            </p>
            <p className="text-sm text-muted-foreground">
              {item.accountMatched ? 'Khớp tài khoản nhận tiền' : 'Không khớp tài khoản nhận tiền'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <ReceiptIcon className="size-3.5" />
              Phải thu theo hóa đơn
            </p>
            {item.sessionId ? (
              <>
                <p className="text-sm font-medium text-foreground tabular-nums">
                  {item.billAmountDueVnd !== null ? formatCurrency(item.billAmountDueVnd) : 'Không tính được'}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {item.tabLabel
                      ? item.sessionStatus === 'OPEN'
                        ? 'Nhóm đang mở'
                        : 'Nhóm đã đóng'
                      : item.sessionStatus === 'OPEN'
                        ? 'Phiên đang mở'
                        : 'Phiên đã đóng'}
                  </span>
                </p>
                <p className="text-sm font-medium text-primary-ink">
                  {differenceLabel ?? 'Kiểm tra lại hóa đơn trước khi ghi nhận'}
                  {item.billUnservedItemCount == null
                    ? ' · Chưa rõ tình trạng giao món'
                    : item.billUnservedItemCount > 0
                      ? ` · Còn ${item.billUnservedItemCount} món chưa giao`
                      : ' · Đã giao đủ món'}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Không ghép được giao dịch với bàn nào. Chỉ có thể kết thúc kiểm tra.
              </p>
            )}
          </div>
        </div>

        {!canApply ? (
          <p className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            Không thể ghi nhận thanh toán cho giao dịch này vì chưa xác định được nhóm đang mở, tài khoản nhận tiền hoặc
            hóa đơn hiện tại.
          </p>
        ) : null}

        <div className="flex flex-col flex-wrap gap-2 sm:flex-row sm:justify-end [&_button]:h-auto [&_button]:min-h-11 [&_button]:whitespace-normal">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="gap-1.5"
            onClick={() => onResolve(item, 'DISMISS')}
          >
            <XCircleIcon className="size-4" />
            Kết thúc kiểm tra
          </Button>
          <Button
            type="button"
            disabled={disabled || !canApply}
            className="gap-1.5"
            onClick={() => onResolve(item, 'APPLY')}
          >
            <CheckCircleIcon className="size-4" />
            Ghi nhận đã nhận tiền
          </Button>
        </div>
        {item.waitingStartedAt ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ClockIcon className="size-3.5" />
            Trước đó nhóm đang chờ giao đủ món; gọi thêm vẫn bị tạm khóa cho tới khi xử lý xong.
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
