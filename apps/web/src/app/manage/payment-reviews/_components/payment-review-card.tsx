import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import type { PaymentReviewItemType } from '@seatly/shared'
import { CheckCircle2, CircleAlert, Clock3, Landmark, Receipt, XCircle } from 'lucide-react'

interface PaymentReviewCardProps {
  item: PaymentReviewItemType
  disabled: boolean
  onResolve: (item: PaymentReviewItemType, action: 'APPLY' | 'DISMISS') => void
}

const REASON_LABELS: Record<string, string> = {
  ACCOUNT_MISMATCH: 'Sai tài khoản nhận tiền',
  ACCOUNT_CONFIG_MISMATCH: 'Cấu hình ngân hàng không khớp',
  QR_NOT_FOUND: 'Không tìm thấy mã QR',
  UNMATCHED_CODE: 'Nội dung chuyển khoản không có mã hợp lệ',
  CROSS_TENANT_CODE: 'Mã QR không thuộc quán này',
  CODE_MISMATCH: 'Mã thanh toán không khớp nội dung chuyển khoản',
  QR_INVALIDATED: 'Mã QR đã hết hiệu lực',
  BILL_CHANGED: 'Hóa đơn đã thay đổi',
  AMOUNT_MISMATCH: 'Số tiền chuyển không khớp QR hoặc hóa đơn',
  MULTIPLE_TRANSFERS: 'Có nhiều giao dịch cho cùng bàn',
  PAYMENT_ALREADY_EXISTS: 'Phiên đã có khoản thanh toán',
  SESSION_NOT_OPEN: 'Phiên đã đóng',
  SESSION_NOT_FOUND: 'Không tìm thấy phiên',
  PAYMENT_ACCOUNT_UNAVAILABLE: 'Tài khoản nhận tiền chưa sẵn sàng',
  PAYMENT_AMOUNT_LIMIT_EXCEEDED: 'Số tiền vượt giới hạn hệ thống',
  RESTAURANT_SUSPENDED: 'Quán đang tạm ngưng hoạt động',
  SEPAY_CONFIG_UNAVAILABLE: 'Cấu hình SePay chưa sẵn sàng',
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

  if (difference === 0) return 'Khớp hóa đơn hiện tại'
  if (difference > 0) return `Thừa ${formatCurrency(difference)} so với hóa đơn hiện tại`

  return `Thiếu ${formatCurrency(Math.abs(difference))} so với hóa đơn hiện tại`
}

export default function PaymentReviewCard({ item, disabled, onResolve }: PaymentReviewCardProps) {
  const canApply = Boolean(
    item.accountMatched &&
    item.sessionId &&
    item.sessionStatus === 'OPEN' &&
    item.billVersion &&
    item.billAmountDueVnd !== null,
  )
  const differenceLabel = getDifferenceLabel(item)
  const reasonLabel = item.reasonCode ? (REASON_LABELS[item.reasonCode] ?? item.reasonCode) : 'Cần kiểm tra thủ công'

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="px-2.5 font-semibold">
              {item.tableName ?? 'Không xác định bàn'}
            </Badge>
            <Badge
              variant="outline"
              className="border-amber-500/30 bg-amber-500/10 font-medium text-amber-700 dark:text-amber-300"
            >
              <CircleAlert className="mr-1 size-3" />
              Cần chủ quán xử lý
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
          <div className="space-y-1 rounded-lg border border-border/60 bg-muted/15 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Landmark className="size-3.5" />
              Lý do cần kiểm tra
            </p>
            <p className="text-sm font-medium text-foreground">{reasonLabel}</p>
            <p className="text-xs text-muted-foreground">
              {item.gateway} · Tài khoản ****{item.accountLast4} ·{' '}
              {item.accountMatched ? 'Khớp tài khoản nhận tiền' : 'Không khớp tài khoản nhận tiền'}
            </p>
          </div>
          <div className="space-y-1 rounded-lg border border-border/60 bg-muted/15 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Receipt className="size-3.5" />
              Hóa đơn hiện tại
            </p>
            {item.sessionId ? (
              <>
                <p className="text-sm font-medium text-foreground tabular-nums">
                  {item.billAmountDueVnd !== null ? formatCurrency(item.billAmountDueVnd) : 'Không tính được'}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {item.sessionStatus === 'OPEN' ? 'Phiên đang mở' : 'Phiên đã đóng'}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {differenceLabel ?? 'Kiểm tra lại hóa đơn trước khi ghi nhận'}
                  {item.billUnservedItemCount && item.billUnservedItemCount > 0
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
            Không thể ghi nhận thanh toán cho giao dịch này vì chưa xác định được phiên đang mở, tài khoản nhận tiền
            hoặc hóa đơn hiện tại.
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className="gap-1.5"
            onClick={() => onResolve(item, 'DISMISS')}
          >
            <XCircle className="size-4" />
            Kết thúc kiểm tra
          </Button>
          <Button
            type="button"
            disabled={disabled || !canApply}
            className="gap-1.5"
            onClick={() => onResolve(item, 'APPLY')}
          >
            <CheckCircle2 className="size-4" />
            Ghi nhận đã thu
          </Button>
        </div>
        {item.waitingStartedAt ? (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Clock3 className="size-3.5" />
            Trước đó bàn đang chờ giao đủ món; gọi thêm vẫn bị tạm khóa cho tới khi xử lý xong.
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}
