import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import {
  formatLedgerAmount,
  paymentConfirmationSourceLabels,
  paymentMethodLabels,
  paymentReconciliationLabels,
  paymentReviewReasonLabels,
  reconciliationLedgerKindLabels,
  reconciliationLedgerStatusBadgeClassName,
  reconciliationLedgerStatusLabels,
} from '@/lib/utils/reconciliation'
import type { ReconciliationLedgerItemType } from '@seatly/shared'
import { CheckCircle2, Clock3, Landmark, QrCode, ReceiptText, ShieldAlert, UserRound, XCircle } from 'lucide-react'

interface ReconciliationLedgerItemProps {
  item: ReconciliationLedgerItemType
  onOpenReview?: () => void
}

const formatAmountVnd = (value: string) => {
  const amount = formatLedgerAmount(value)
  return amount === null ? `${value} ₫` : formatCurrency(amount)
}

const formatDifferenceLabel = (item: ReconciliationLedgerItemType) => {
  if (item.amountDueVnd === null || item.amountReceivedVnd === null) return null

  const difference = item.amountReceivedVnd - item.amountDueVnd

  if (difference === 0) return 'Khớp hóa đơn'
  if (difference > 0) return `Thừa ${formatCurrency(difference)} so với hóa đơn`
  return `Thiếu ${formatCurrency(Math.abs(difference))} so với hóa đơn`
}

export default function ReconciliationLedgerItem({ item, onOpenReview }: ReconciliationLedgerItemProps) {
  const statusLabel = reconciliationLedgerStatusLabels[item.status]
  const statusClassName = reconciliationLedgerStatusBadgeClassName[item.status]
  const kindLabel = reconciliationLedgerKindLabels[item.kind]
  const code = item.transferCode ?? item.paymentReference
  const reasonLabel = item.reasonCode ? (paymentReviewReasonLabels[item.reasonCode] ?? item.reasonCode) : null
  const differenceLabel = item.kind === 'PAYMENT' ? formatDifferenceLabel(item) : null

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="px-2.5 font-semibold">
              {item.tableName ?? 'Không xác định bàn'}
            </Badge>
            <Badge variant="outline" className="font-medium">
              {kindLabel}
            </Badge>
            <Badge variant="outline" className={`font-medium ${statusClassName}`}>
              {statusLabel}
            </Badge>
            {code ? <span className="font-mono text-xs font-semibold text-muted-foreground">{code}</span> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Ghi nhận lúc {formatDateTimeToShortLocaleString(item.eventAt)}
            {item.kind !== 'QR' && item.occurredAt && item.occurredAt !== item.receivedAt
              ? ` · Giao dịch ngân hàng lúc ${formatDateTimeToShortLocaleString(item.occurredAt)}`
              : ''}
            {item.guestDisplayName ? ` · ${item.guestDisplayName}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">
            {item.kind === 'PAYMENT' ? 'Thực nhận' : item.kind === 'BANK_TRANSACTION' ? 'Số tiền chuyển' : 'Số tiền QR'}
          </p>
          <p className="text-lg font-semibold text-foreground tabular-nums">{formatAmountVnd(item.amountVnd)}</p>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 rounded-lg border border-border/60 bg-muted/15 p-3">
            {item.kind === 'PAYMENT' ? (
              <>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ReceiptText className="size-3.5" />
                  Khoản thu đã xác nhận
                </p>
                <p className="text-sm font-medium text-foreground">
                  {item.paymentMethod ? paymentMethodLabels[item.paymentMethod] : '—'}
                  {item.confirmationSource ? ` · ${paymentConfirmationSourceLabels[item.confirmationSource]}` : ''}
                  {item.reconciliation ? ` · ${paymentReconciliationLabels[item.reconciliation]}` : ''}
                </p>
                <p className="text-xs text-muted-foreground">
                  Phải thu {item.amountDueVnd !== null ? formatCurrency(item.amountDueVnd) : '—'} · Thực nhận{' '}
                  {item.amountReceivedVnd !== null ? formatCurrency(item.amountReceivedVnd) : '—'}
                  {differenceLabel ? ` · ${differenceLabel}` : ''}
                </p>
                {item.reconciliationNote ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Lý do đối soát: {item.reconciliationNote}
                  </p>
                ) : null}
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <UserRound className="size-3.5" />
                  Xác nhận bởi {item.confirmedByName ?? (item.confirmationSource === 'SEPAY' ? 'SePay tự động' : '—')}
                </p>
              </>
            ) : item.kind === 'BANK_TRANSACTION' ? (
              <>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Landmark className="size-3.5" />
                  Giao dịch ngân hàng
                </p>
                <p className="text-sm font-medium text-foreground">
                  {item.gateway ?? 'Ngân hàng'} · Tài khoản ****{item.accountLast4 ?? '—'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.accountMatched === true
                    ? 'Khớp tài khoản nhận tiền'
                    : item.accountMatched === false
                      ? 'Không khớp tài khoản nhận tiền'
                      : 'Chưa xác định tài khoản nhận tiền'}
                </p>
                {reasonLabel ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">Lý do: {reasonLabel}</p>
                ) : null}
                {item.status === 'WAITING_SERVICE' ? (
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <Clock3 className="mt-0.5 size-3.5 shrink-0" />
                    Đã khớp tiền, đang chờ giao đủ món; hệ thống tự kiểm tra lại khi giao món cuối.
                  </p>
                ) : null}
                {item.status === 'REVIEW' ? (
                  <div className="space-y-2 pt-1">
                    <p className="flex items-start gap-1.5 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                      <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                      Chỉ chủ quán xử lý giao dịch này tại tab Cần xử lý.
                    </p>
                    {onOpenReview ? (
                      <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={onOpenReview}>
                        Mở tab Cần xử lý
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                {item.status === 'DISMISSED' ? (
                  <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                    <XCircle className="mt-0.5 size-3.5 shrink-0" />
                    Đã kết thúc kiểm tra, không ghi nhận doanh thu.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <QrCode className="size-3.5" />
                  QR thanh toán {item.qrVersion ? `phiên bản ${item.qrVersion}` : ''}
                </p>
                {item.status === 'PENDING' ? (
                  <p className="text-sm font-medium text-foreground">Đang chờ khách quét mã chuyển khoản</p>
                ) : (
                  <p className="text-sm font-medium text-foreground">
                    Hết hiệu lực
                    {item.qrInvalidatedAt ? ` lúc ${formatDateTimeToShortLocaleString(item.qrInvalidatedAt)}` : ''}
                  </p>
                )}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.status === 'PENDING'
                    ? 'QR chưa có hạn tự động theo thời gian.'
                    : 'Hóa đơn đã thay đổi hoặc phiên đã đóng; khách không nên chuyển thêm theo mã này.'}
                </p>
              </>
            )}
          </div>

          <div className="space-y-1 rounded-lg border border-border/60 bg-muted/15 p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CheckCircle2 className="size-3.5" />
              Thông tin phiên &amp; mã tham chiếu
            </p>
            <p className="text-sm font-medium text-foreground">
              {item.tableName ?? 'Không xác định bàn'}
              {item.sessionStatus ? ` · ${item.sessionStatus === 'OPEN' ? 'Phiên đang mở' : 'Phiên đã đóng'}` : ''}
            </p>
            <p className="text-xs text-muted-foreground">
              Mã QR: {item.transferCode ? <span className="font-mono">{item.transferCode}</span> : '—'}
              {' · '}
              Mã hóa đơn: {item.paymentReference ? <span className="font-mono">{item.paymentReference}</span> : '—'}
            </p>
            {item.kind !== 'QR' && item.kind !== 'PAYMENT' && item.waitingStartedAt ? (
              <p className="text-xs text-muted-foreground">
                Chờ giao món từ {formatDateTimeToShortLocaleString(item.waitingStartedAt)}
              </p>
            ) : null}
            {item.kind === 'PAYMENT' && item.gateway ? (
              <p className="text-xs text-muted-foreground">
                Ngân hàng: {item.gateway} · Tài khoản ****{item.accountLast4 ?? '—'}
                {item.accountMatched ? ' · Khớp tài khoản' : ''}
              </p>
            ) : null}
            {item.providerTransactionId ? (
              <p className="text-xs text-muted-foreground">
                Mã giao dịch ngân hàng: <span className="font-mono">{item.providerTransactionId}</span>
              </p>
            ) : null}
            {item.kind === 'PAYMENT' && item.transferCode ? (
              <p className="text-xs text-muted-foreground">Nguồn tiền đã đối chiếu với QR {item.transferCode}.</p>
            ) : null}
            {item.kind === 'BANK_TRANSACTION' && (item.resolvedAt || item.resolvedByName || item.resolutionNote) ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Xử lý bởi {item.resolvedByName ?? '—'}
                {item.resolvedAt ? ` lúc ${formatDateTimeToShortLocaleString(item.resolvedAt)}` : ''}
                {item.resolutionNote ? ` · Lý do: ${item.resolutionNote}` : ''}
              </p>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
