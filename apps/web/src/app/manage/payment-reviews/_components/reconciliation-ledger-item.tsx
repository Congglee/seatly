import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import {
  formatLedgerAmount,
  paymentConfirmationSourceLabels,
  paymentMethodLabels,
  paymentReconciliationLabels,
  paymentReviewReasonLabels,
  reconciliationLedgerKindLabels,
  reconciliationLedgerStatusBadgeVariant,
  reconciliationLedgerStatusLabels,
} from '@/lib/utils/reconciliation'
import type { ReconciliationLedgerItemType } from '@seatly/shared'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { useId, useState, type ReactNode } from 'react'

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

  if (difference === 0) return 'Khớp số phải thu'
  if (difference > 0) return `Thừa ${formatCurrency(difference)} so với số phải thu`
  return `Thiếu ${formatCurrency(Math.abs(difference))} so với số phải thu`
}

interface DetailFieldProps {
  label: string
  children: ReactNode
}

function DetailField({ label, children }: DetailFieldProps) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words text-foreground">{children}</dd>
    </div>
  )
}

export default function ReconciliationLedgerItem({ item, onOpenReview }: ReconciliationLedgerItemProps) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const statusLabel = reconciliationLedgerStatusLabels[item.status]
  const statusVariant = reconciliationLedgerStatusBadgeVariant[item.status]
  const kindLabel = reconciliationLedgerKindLabels[item.kind]
  const code = item.transferCode ?? item.paymentReference
  const reasonLabel = item.reasonCode ? (paymentReviewReasonLabels[item.reasonCode] ?? item.reasonCode) : null
  const differenceLabel = item.kind === 'PAYMENT' ? formatDifferenceLabel(item) : null
  const amountLabel =
    item.kind === 'PAYMENT' ? 'Thực nhận' : item.kind === 'BANK_TRANSACTION' ? 'Số tiền chuyển' : 'Số tiền QR'
  const isReview = item.status === 'REVIEW'
  const isWaitingService = item.status === 'WAITING_SERVICE'

  return (
    <div className={cn('px-4 py-3', isReview && 'bg-status-warning-surface/50')}>
      <button
        type="button"
        className="flex w-full flex-col gap-3 rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between"
        aria-expanded={expanded}
        aria-controls={detailsId}
        onClick={() => setExpanded((current) => !current)}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-foreground tabular-nums">
              {formatDateTimeToShortLocaleString(item.eventAt)}
            </span>
            <span className="text-sm font-medium text-foreground">
              {item.tableName ?? 'Không xác định bàn'}
              {item.tabLabel ? ` · ${item.tabLabel}` : ''}
            </span>
            <span className="text-xs text-muted-foreground">{kindLabel}</span>
            <Badge variant={statusVariant} className="px-1.5 py-0 text-xs font-medium">
              {statusLabel}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {code ? <span className="font-mono font-medium text-foreground/80">{code}</span> : null}
            {item.guestDisplayName ? <span>{item.guestDisplayName}</span> : null}
            {isReview ? <span className="font-medium text-status-danger">Cần chủ quán xử lý</span> : null}
            {isWaitingService ? <span className="font-medium text-status-warning">Chờ giao đủ món</span> : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
          <div className="text-right">
            <p className="text-sm font-semibold text-foreground tabular-nums">{formatAmountVnd(item.amountVnd)}</p>
            <p className="text-xs text-muted-foreground">{amountLabel}</p>
          </div>
          <CaretDownIcon
            className={cn('size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')}
            aria-hidden="true"
          />
        </div>
      </button>

      {expanded ? (
        <div id={detailsId} className="mt-3 space-y-3">
          <Separator className="bg-border/60" />
          <dl className="grid gap-x-6 gap-y-3 text-xs sm:grid-cols-2">
            {item.kind === 'PAYMENT' ? (
              <>
                <DetailField label="Phương thức & nguồn xác nhận">
                  {item.paymentMethod ? paymentMethodLabels[item.paymentMethod] : '—'}
                  {item.confirmationSource ? ` · ${paymentConfirmationSourceLabels[item.confirmationSource]}` : ''}
                  {item.reconciliation ? ` · ${paymentReconciliationLabels[item.reconciliation]}` : ''}
                </DetailField>
                <DetailField label="Phải thu · Thực nhận">
                  {item.amountDueVnd !== null ? formatCurrency(item.amountDueVnd) : '—'} ·{' '}
                  {item.amountReceivedVnd !== null ? formatCurrency(item.amountReceivedVnd) : '—'}
                </DetailField>
                <DetailField label="Chênh lệch">{differenceLabel ?? '—'}</DetailField>
                <DetailField label="Người xác nhận">
                  {item.confirmedByName ?? (item.confirmationSource === 'SEPAY' ? 'SePay tự động' : '—')}
                  {item.confirmedAt ? ` · ${formatDateTimeToShortLocaleString(item.confirmedAt)}` : ''}
                </DetailField>
                {item.reconciliationNote ? (
                  <DetailField label="Lý do đối soát">{item.reconciliationNote}</DetailField>
                ) : null}
                {item.gateway ? (
                  <DetailField label="Ngân hàng nhận tiền">
                    {item.gateway} · Tài khoản ****{item.accountLast4 ?? '—'}
                    {item.accountMatched ? ' · Khớp tài khoản' : ''}
                  </DetailField>
                ) : null}
                {item.transferCode ? (
                  <DetailField label="Nguồn tiền đối chiếu">QR {item.transferCode}</DetailField>
                ) : null}
              </>
            ) : item.kind === 'BANK_TRANSACTION' ? (
              <>
                <DetailField label="Ngân hàng nhận tiền">
                  {item.gateway ?? 'Ngân hàng'} · Tài khoản ****{item.accountLast4 ?? '—'}
                </DetailField>
                <DetailField label="Đối chiếu tài khoản">
                  {item.accountMatched === true
                    ? 'Khớp tài khoản nhận tiền'
                    : item.accountMatched === false
                      ? 'Không khớp tài khoản nhận tiền'
                      : 'Chưa xác định tài khoản nhận tiền'}
                </DetailField>
                {reasonLabel ? <DetailField label="Lý do kiểm tra">{reasonLabel}</DetailField> : null}
                {isWaitingService ? (
                  <DetailField label="Trạng thái giao món">
                    Đã khớp tiền, đang chờ giao đủ món; hệ thống tự kiểm tra lại khi giao món cuối.
                  </DetailField>
                ) : null}
                {isReview ? (
                  <DetailField label="Xử lý">Chỉ chủ quán xử lý giao dịch này tại tab Cần xử lý.</DetailField>
                ) : null}
                {item.status === 'DISMISSED' ? (
                  <DetailField label="Kết quả">Đã kết thúc kiểm tra, không ghi nhận doanh thu.</DetailField>
                ) : null}
                {item.waitingStartedAt ? (
                  <DetailField label="Chờ giao món từ">
                    {formatDateTimeToShortLocaleString(item.waitingStartedAt)}
                  </DetailField>
                ) : null}
                {item.resolvedAt || item.resolvedByName || item.resolutionNote ? (
                  <DetailField label="Xử lý bởi">
                    {item.resolvedByName ?? '—'}
                    {item.resolvedAt ? ` · ${formatDateTimeToShortLocaleString(item.resolvedAt)}` : ''}
                    {item.resolutionNote ? ` · Lý do: ${item.resolutionNote}` : ''}
                  </DetailField>
                ) : null}
              </>
            ) : (
              <>
                <DetailField label="QR thanh toán">{item.qrVersion ? `Phiên bản ${item.qrVersion}` : '—'}</DetailField>
                <DetailField label="Trạng thái QR">
                  {item.status === 'PENDING'
                    ? 'Đang chờ khách quét mã chuyển khoản; chưa có hạn tự động theo thời gian.'
                    : `Hết hiệu lực${item.qrInvalidatedAt ? ` lúc ${formatDateTimeToShortLocaleString(item.qrInvalidatedAt)}` : ''}. Hóa đơn đã thay đổi hoặc nhóm/phiên đã đóng; không nên chuyển thêm theo mã này.`}
                </DetailField>
              </>
            )}
            <DetailField label="Thời gian">
              Ghi nhận {formatDateTimeToShortLocaleString(item.eventAt)}
              {item.occurredAt ? ` · Giao dịch ${formatDateTimeToShortLocaleString(item.occurredAt)}` : ''}
              {item.receivedAt ? ` · Nhận ${formatDateTimeToShortLocaleString(item.receivedAt)}` : ''}
            </DetailField>
            <DetailField label="Bàn & nhóm">
              {item.tableName ?? 'Không xác định bàn'}
              {item.tabLabel ? ` · ${item.tabLabel}` : ''}
              {item.sessionStatus
                ? ` · ${item.tabLabel ? 'Nhóm' : 'Phiên'} ${item.sessionStatus === 'OPEN' ? 'đang mở' : 'đã đóng'}`
                : ''}
              {item.guestDisplayName ? ` · ${item.guestDisplayName}` : ''}
            </DetailField>
            <DetailField label="Mã tham chiếu">
              Mã QR: {item.transferCode ? <span className="font-mono">{item.transferCode}</span> : '—'} · Mã hóa đơn:{' '}
              {item.paymentReference ? <span className="font-mono">{item.paymentReference}</span> : '—'}
              {item.providerTransactionId ? (
                <>
                  {' '}
                  · Mã giao dịch: <span className="font-mono">{item.providerTransactionId}</span>
                </>
              ) : null}
            </DetailField>
          </dl>
          {isReview && onOpenReview ? (
            <Button type="button" variant="outline" size="sm" className="h-11" onClick={onOpenReview}>
              Mở tab Cần xử lý
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
