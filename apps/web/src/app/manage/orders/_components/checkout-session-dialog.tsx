import OrderStatusBadge from '@/components/order-status-badge'
import VietQrCode from '@/components/viet-qr-code'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { StaffRole } from '@/constants/auth'
import { useConfirm } from '@/hooks/use-confirm'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString, formatDateTimeToTimeString } from '@/lib/utils/date'
import { getGuestDisplayLabel } from '@/lib/utils/order'
import { useAuth } from '@/providers/auth-provider'
import { useAbandonSessionMutation, useConfirmPaymentMutation, useSessionBillQuery } from '@/queries/use-checkout'
import { useEnsureSessionPaymentQrMutation, useSessionPaymentQrQuery } from '@/queries/use-vietqr'
import type { BillItemType, PaymentMethod } from '@seatly/shared'
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock3,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

interface CheckoutSessionDialogProps {
  open: boolean
  sessionId: string | null
  onOpenChange: (open: boolean) => void
  onRequestCancelItem: (item: BillItemType, contextLabel: string) => void
}

export default function CheckoutSessionDialog({
  open,
  sessionId,
  onOpenChange,
  onRequestCancelItem,
}: CheckoutSessionDialogProps) {
  const { profile } = useAuth()
  const billQuery = useSessionBillQuery(open ? sessionId : null)
  const confirmPaymentMutation = useConfirmPaymentMutation()
  const abandonMutation = useAbandonSessionMutation()
  const ensurePaymentQrMutation = useEnsureSessionPaymentQrMutation()
  const [AbandonConfirmDialog, confirmAbandon] = useConfirm(
    'Đóng phiên không thanh toán',
    'Phiên sẽ đóng với lý do khách bỏ về và không ghi nhận doanh thu. Bạn có chắc muốn tiếp tục?',
    'destructive',
  )
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [receivedInput, setReceivedInput] = useState('')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const initializedBillSessionRef = useRef<string | null>(null)
  const paymentQrQuery = useSessionPaymentQrQuery(
    sessionId,
    open && paymentMethod === 'VIETQR' && (billQuery.data?.settlementStatus ?? 'UNCONFIRMED') === 'UNCONFIRMED',
  )
  const { refetch: refetchBill } = billQuery
  const { refetch: refetchPaymentQr } = paymentQrQuery

  const bill = billQuery.data
  const billSessionId = bill?.sessionId
  const billAmountDueVnd = bill?.amountDueVnd
  const settlementStatus = bill?.settlementStatus ?? 'UNCONFIRMED'
  const isPaymentUnderReview = settlementStatus === 'WAITING_SERVICE' || settlementStatus === 'REVIEW'
  const isOwner = profile.role === StaffRole.OWNER
  const activeQr =
    paymentQrQuery.isFetching || paymentQrQuery.isError || settlementStatus !== 'UNCONFIRMED'
      ? null
      : (paymentQrQuery.data?.qr ?? null)

  useEffect(() => {
    if (!open) return

    setPaymentMethod('CASH')
  }, [open, billSessionId])

  useEffect(() => {
    if (!open || !sessionId) return

    void refetchBill()
  }, [open, sessionId, refetchBill])

  useEffect(() => {
    if (!open || !sessionId || paymentMethod !== 'VIETQR' || settlementStatus !== 'UNCONFIRMED') return

    void refetchPaymentQr()
  }, [open, sessionId, paymentMethod, settlementStatus, refetchPaymentQr])

  useEffect(() => {
    if (!open) {
      initializedBillSessionRef.current = null
      return
    }

    if (!billSessionId || billAmountDueVnd === undefined) return
    if (billQuery.isFetching) return
    if (initializedBillSessionRef.current === billSessionId) return

    initializedBillSessionRef.current = billSessionId
    setReceivedInput(String(billAmountDueVnd))
    setNote('')
    setFormError(null)
  }, [open, billSessionId, billAmountDueVnd, billQuery.isFetching])

  const parsedReceived = receivedInput === '' ? null : Number(receivedInput)
  const isReceivedValid = parsedReceived !== null && Number.isSafeInteger(parsedReceived) && parsedReceived >= 0
  const reconciliation =
    bill && isReceivedValid
      ? parsedReceived === bill.amountDueVnd
        ? 'EXACT'
        : parsedReceived < bill.amountDueVnd
          ? 'UNDERPAID'
          : 'OVERPAID'
      : null
  const differenceVnd = bill && parsedReceived !== null ? Math.abs(bill.amountDueVnd - parsedReceived) : 0
  const noteRequired = reconciliation === 'UNDERPAID' || reconciliation === 'OVERPAID'
  const trimmedNote = note.trim()
  const isProcessing =
    confirmPaymentMutation.isPending || abandonMutation.isPending || ensurePaymentQrMutation.isPending
  const isClosed = bill?.status === 'CLOSED'
  const requiresVietQr = paymentMethod === 'VIETQR'
  const pendingTransfer = bill?.pendingTransfer ?? paymentQrQuery.data?.pendingTransfer ?? null
  const activeQrMatchesBill = Boolean(activeQr && bill && activeQr.amountVnd === bill.amountDueVnd)
  const hasUnresolvedPendingTransfer = Boolean(pendingTransfer && !activeQrMatchesBill)
  const canConfirm =
    Boolean(bill) &&
    !isClosed &&
    settlementStatus === 'UNCONFIRMED' &&
    !billQuery.isFetching &&
    isReceivedValid &&
    parsedReceived !== null &&
    (!noteRequired || trimmedNote.length > 0) &&
    (!requiresVietQr || activeQrMatchesBill || Boolean(pendingTransfer)) &&
    !isProcessing
  const guestLabel = bill ? getGuestDisplayLabel(bill.tableName, bill.guestDisplayName) : null
  const contextLabel = bill ? (guestLabel ? `${bill.tableName} · ${guestLabel}` : bill.tableName) : ''

  const handleConfirmPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!bill || !canConfirm || parsedReceived === null) return

    setFormError(null)

    try {
      await confirmPaymentMutation.mutateAsync({
        sessionId: bill.sessionId,
        body: {
          method: paymentMethod,
          billVersion: bill.billVersion,
          amountReceivedVnd: parsedReceived,
          reconciliationNote: noteRequired ? trimmedNote : undefined,
        },
      })
      toast.success(
        paymentMethod === 'VIETQR' ? 'Đã xác nhận chuyển khoản và đóng phiên' : 'Đã xác nhận thanh toán và đóng phiên',
      )
      onOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void billQuery.refetch()
    }
  }

  const handleEnsurePaymentQr = async () => {
    if (!bill || isProcessing) return

    setFormError(null)

    try {
      await ensurePaymentQrMutation.mutateAsync(bill.sessionId)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void paymentQrQuery.refetch()
    }
  }

  const handleAbandon = async () => {
    if (!bill || isProcessing || isPaymentUnderReview) return
    if (!(await confirmAbandon())) return

    setFormError(null)

    try {
      await abandonMutation.mutateAsync(bill.sessionId)
      toast.success('Đã đóng phiên không thanh toán')
      onOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void billQuery.refetch()
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
          <form onSubmit={(event) => void handleConfirmPayment(event)}>
            <DialogHeader className="pr-6 text-left">
              <DialogTitle>Thanh toán &amp; đóng phiên</DialogTitle>
              <DialogDescription>
                {bill
                  ? `${contextLabel} · Mở lúc ${formatDateTimeToShortLocaleString(bill.openedAt)}`
                  : 'Đang tải thông tin phiên...'}
              </DialogDescription>
            </DialogHeader>

            {billQuery.isLoading ? (
              <div className="mt-4 space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-28 w-full" />
              </div>
            ) : billQuery.isError ? (
              <Alert variant="destructive" className="mt-4">
                <AlertCircle />
                <AlertTitle>Không thể tải bill</AlertTitle>
                <AlertDescription>{getApiErrorMessage(billQuery.error)}</AlertDescription>
                <div className="col-start-2 mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
                    onClick={() => void billQuery.refetch()}
                  >
                    <RefreshCw className="size-3.5" />
                    Thử lại
                  </Button>
                </div>
              </Alert>
            ) : !bill ? (
              <Alert variant="destructive" className="mt-4">
                <AlertCircle />
                <AlertTitle>Không tìm thấy phiên</AlertTitle>
                <AlertDescription>Phiên phục vụ không tồn tại hoặc không thuộc quán này.</AlertDescription>
              </Alert>
            ) : isClosed ? (
              <Alert className="mt-4">
                <AlertCircle />
                <AlertTitle>Phiên đã đóng</AlertTitle>
                <AlertDescription>Phiên này vừa được đóng. Không thể thanh toán thêm.</AlertDescription>
              </Alert>
            ) : (
              <div className="mt-4 space-y-4">
                {settlementStatus === 'WAITING_SERVICE' ? (
                  <Alert className="border-emerald-500/30 bg-emerald-500/[0.06] *:[svg]:text-emerald-700 dark:*:[svg]:text-emerald-300">
                    <Clock3 />
                    <AlertTitle className="text-emerald-900 dark:text-emerald-200">
                      Đã nhận đủ tiền · Đang chờ giao đủ món
                    </AlertTitle>
                    <AlertDescription className="text-emerald-800 dark:text-emerald-300/90">
                      Hệ thống đã ghi nhận giao dịch chuyển khoản. Bàn đang tạm khóa gọi thêm. Khi nhân viên giao món
                      cuối cùng, phiên sẽ tự động hoàn tất nếu giao dịch vẫn khớp. Không thu thêm tiền tại bàn này.
                    </AlertDescription>
                  </Alert>
                ) : settlementStatus === 'REVIEW' ? (
                  <Alert className="border-amber-500/30 bg-amber-500/[0.08] *:[svg]:text-amber-700 dark:*:[svg]:text-amber-300">
                    <ShieldAlert />
                    <AlertTitle className="text-amber-900 dark:text-amber-200">
                      Giao dịch cần chủ quán đối soát
                    </AlertTitle>
                    <AlertDescription className="space-y-2 text-amber-800 dark:text-amber-300/90">
                      <p>Không thu thêm tiền hoặc đóng phiên cho tới khi chủ quán xử lý xong giao dịch chuyển khoản.</p>
                      {isOwner ? (
                        <Button asChild type="button" variant="outline" size="sm" className="h-8 gap-1.5">
                          <Link href="/manage/payment-reviews">Mở trang đối soát</Link>
                        </Button>
                      ) : (
                        <p>Vui lòng báo chủ quán xử lý tại mục Đối soát thanh toán.</p>
                      )}
                    </AlertDescription>
                  </Alert>
                ) : bill.unservedItemCount > 0 ? (
                  <Alert className="border-amber-500/30 bg-amber-500/[0.08] *:[svg]:text-amber-700 dark:*:[svg]:text-amber-300">
                    <TriangleAlert />
                    <AlertTitle className="text-amber-900 dark:text-amber-200">
                      Còn {bill.unservedItemCount} món chưa giao
                    </AlertTitle>
                    <AlertDescription className="text-amber-800 dark:text-amber-300/90">
                      Bạn có thể huỷ món có lý do hoặc vẫn tính vào bill trước khi xác nhận thanh toán.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {hasUnresolvedPendingTransfer && pendingTransfer ? (
                  <Alert className="border-sky-500/30 bg-sky-500/[0.08] *:[svg]:text-sky-700 dark:*:[svg]:text-sky-300">
                    <AlertCircle />
                    <AlertTitle className="text-sky-900 dark:text-sky-200">
                      Khách đã báo chuyển khoản cho bill trước
                    </AlertTitle>
                    <AlertDescription className="text-sky-800 dark:text-sky-300/90">
                      {formatCurrency(pendingTransfer.amountVnd)} lúc{' '}
                      {formatDateTimeToTimeString(pendingTransfer.transferReportedAt)}. Vui lòng đối chiếu số tiền thực
                      nhận theo bill hiện tại trước khi xác nhận thanh toán.
                    </AlertDescription>
                  </Alert>
                ) : null}

                <div className="overflow-hidden rounded-lg border border-border/70">
                  <div className="border-b border-border/60 bg-muted/20 px-3 py-2">
                    <h3 className="text-xs font-semibold text-foreground">Món trong bill</h3>
                  </div>
                  {bill.items.length === 0 ? (
                    <p className="px-3 py-5 text-center text-xs text-muted-foreground">
                      Phiên chưa có món nào để tính tiền.
                    </p>
                  ) : (
                    <div className="max-h-64 divide-y divide-border/50 overflow-y-auto">
                      {bill.items.map((item) => (
                        <div
                          key={item.id}
                          className={cn('flex items-start gap-3 px-3 py-2.5', item.isUnserved && 'bg-amber-500/[0.04]')}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-medium text-foreground">
                                {item.nameSnapshot}{' '}
                                <span className="text-muted-foreground tabular-nums">×{item.quantity}</span>
                              </span>
                              <OrderStatusBadge status={item.status} />
                            </div>
                            {item.options.length > 0 ? (
                              <p className="text-xs text-muted-foreground">
                                {item.options.map((option) => option.optionNameSnapshot).join(' · ')}
                              </p>
                            ) : null}
                            {item.note ? (
                              <p className="text-xs break-words text-muted-foreground">Ghi chú: {item.note}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <span className="text-sm font-semibold tabular-nums">
                              {formatCurrency(item.lineTotalVnd)}
                            </span>
                            {item.isUnserved ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                className="gap-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                disabled={isProcessing || isPaymentUnderReview}
                                onClick={() => onRequestCancelItem(item, contextLabel)}
                              >
                                <XCircle className="size-3.5" />
                                Huỷ món
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3 rounded-lg border border-border/70 bg-muted/15 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">Tổng bill ({bill.itemCount} món)</span>
                    <span className="text-base font-semibold text-foreground tabular-nums">
                      {formatCurrency(bill.amountDueVnd)}
                    </span>
                  </div>

                  <div className="space-y-2 border-t border-border/60 pt-3">
                    <p className="text-xs font-medium text-foreground">Phương thức thanh toán</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                          'h-10 justify-center gap-2',
                          paymentMethod === 'CASH' &&
                            'border-primary/60 bg-primary/10 text-foreground hover:bg-primary/15',
                        )}
                        aria-pressed={paymentMethod === 'CASH'}
                        disabled={isProcessing || isPaymentUnderReview}
                        onClick={() => setPaymentMethod('CASH')}
                      >
                        <Banknote className="size-4" />
                        Tiền mặt
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                          'h-10 justify-center gap-2',
                          paymentMethod === 'VIETQR' &&
                            'border-primary/60 bg-primary/10 text-foreground hover:bg-primary/15',
                        )}
                        aria-pressed={paymentMethod === 'VIETQR'}
                        disabled={isProcessing || isPaymentUnderReview}
                        onClick={() => setPaymentMethod('VIETQR')}
                      >
                        <QrCode className="size-4" />
                        VietQR
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {paymentMethod === 'CASH'
                        ? 'Nhập số tiền thực nhận và xác nhận sau khi đã đếm tiền.'
                        : 'Cho khách quét mã QR, chờ khách báo chuyển khoản rồi đối chiếu trước khi xác nhận.'}
                    </p>
                  </div>

                  {paymentMethod === 'VIETQR' ? (
                    <div className="rounded-lg border border-border/60 bg-background p-3">
                      {paymentQrQuery.isLoading || paymentQrQuery.isFetching ? (
                        <div className="flex flex-col items-center gap-2" aria-hidden="true">
                          <Skeleton className="size-44 rounded-lg" />
                          <Skeleton className="h-3 w-32" />
                          <Skeleton className="h-3 w-44" />
                        </div>
                      ) : paymentQrQuery.isError ? (
                        <div className="flex flex-col items-center gap-2 text-center" role="alert">
                          <p className="text-xs text-destructive">
                            Không thể tải mã QR: {getApiErrorMessage(paymentQrQuery.error)}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
                            onClick={() => void paymentQrQuery.refetch()}
                          >
                            <RefreshCw className="size-3.5" />
                            Thử lại
                          </Button>
                        </div>
                      ) : activeQr && activeQrMatchesBill ? (
                        <div className="flex flex-col items-center gap-2.5 text-center">
                          <VietQrCode value={activeQr.payload} size={220} />
                          <div className="space-y-0.5">
                            <p className="text-xs text-muted-foreground">Số tiền trên mã QR</p>
                            <p className="text-lg font-semibold text-foreground tabular-nums">
                              {formatCurrency(activeQr.amountVnd)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Nội dung:{' '}
                              <span className="font-mono font-semibold text-foreground">
                                {activeQr.paymentReference}
                              </span>
                            </p>
                          </div>
                          {activeQr.transferReportedAt ? (
                            <div className="w-full rounded-lg border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-left text-xs leading-relaxed text-sky-700 dark:text-sky-300">
                              Khách đã báo chuyển khoản lúc {formatDateTimeToTimeString(activeQr.transferReportedAt)}.
                              Vui lòng đối chiếu ứng dụng ngân hàng trước khi xác nhận.
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              Chưa có báo chuyển khoản từ khách. Mã QR cũng hiển thị trên màn hình của khách.
                            </p>
                          )}
                        </div>
                      ) : hasUnresolvedPendingTransfer && pendingTransfer ? (
                        <div className="flex flex-col items-center gap-2 text-center">
                          <p className="text-xs text-muted-foreground">
                            Khách đã báo chuyển khoản cho bill trước. Vui lòng đối chiếu số tiền thực nhận và xác nhận
                            thanh toán; không tạo mã QR mới cho tới khi xử lý xong.
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-center">
                          <p className="text-xs text-muted-foreground">
                            {activeQr
                              ? 'Mã QR hiện tại không khớp với bill mới. Hãy tạo lại mã QR.'
                              : 'Chưa có mã QR cho bill hiện tại.'}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-9 gap-1.5"
                            disabled={ensurePaymentQrMutation.isPending}
                            onClick={() => void handleEnsurePaymentQr()}
                          >
                            {ensurePaymentQrMutation.isPending ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <QrCode className="size-3.5" />
                            )}
                            {activeQr ? 'Tạo lại mã QR' : 'Tạo mã QR VietQR'}
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="checkout-received-amount" className="text-xs font-medium">
                        Số tiền thực nhận
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        className="h-7 px-2 text-xs text-muted-foreground"
                        disabled={isProcessing || isPaymentUnderReview}
                        onClick={() => setReceivedInput(String(bill.amountDueVnd))}
                      >
                        Dùng đúng bill
                      </Button>
                    </div>
                    <Input
                      id="checkout-received-amount"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={receivedInput}
                      onChange={(event) => setReceivedInput(event.target.value.replace(/\D/g, ''))}
                      disabled={isProcessing || isPaymentUnderReview}
                      className="h-10 font-semibold tabular-nums"
                      aria-describedby="checkout-reconciliation-summary"
                    />
                  </div>

                  {reconciliation ? (
                    <div
                      id="checkout-reconciliation-summary"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge
                          variant="outline"
                          className={cn(
                            'px-1.5 font-medium',
                            reconciliation === 'EXACT'
                              ? 'border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300',
                          )}
                        >
                          {reconciliation === 'EXACT'
                            ? 'Đủ bill'
                            : reconciliation === 'UNDERPAID'
                              ? 'Thiếu tiền'
                              : 'Thừa tiền'}
                        </Badge>
                        {reconciliation === 'EXACT' ? (
                          <span className="text-muted-foreground">Khớp với số tiền phải thu</span>
                        ) : (
                          <span className="text-muted-foreground">
                            {formatCurrency(differenceVnd)} {reconciliation === 'UNDERPAID' ? 'còn thiếu' : 'thừa'}
                          </span>
                        )}
                      </div>
                      {reconciliation === 'EXACT' ? null : (
                        <span className="text-xs font-medium text-amber-700 dark:text-amber-300">Cần nhập lý do</span>
                      )}
                    </div>
                  ) : receivedInput !== '' ? (
                    <p className="text-xs text-destructive" role="alert">
                      Số tiền thực nhận không hợp lệ.
                    </p>
                  ) : null}

                  {noteRequired ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-reconciliation-note" className="text-xs font-medium">
                        Lý do {reconciliation === 'UNDERPAID' ? 'thiếu tiền' : 'thừa tiền'}{' '}
                        <span className="text-destructive">*</span>
                      </Label>
                      <Textarea
                        id="checkout-reconciliation-note"
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder={
                          reconciliation === 'UNDERPAID'
                            ? 'Ví dụ: khách thiếu tiền, hẹn bù sau...'
                            : 'Ví dụ: khách bo thêm tiền...'
                        }
                        maxLength={200}
                        rows={2}
                        disabled={isProcessing || isPaymentUnderReview}
                        className="resize-none"
                      />
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>Bắt buộc nhập lý do khi số thực nhận khác bill.</span>
                        <span className="tabular-nums">{note.length}/200</span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium text-foreground">Khách bỏ về không thanh toán</p>
                    <p className="text-xs text-muted-foreground">
                      Đóng phiên với lý do khách bỏ về; bill vẫn được lưu cho báo cáo.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 shrink-0 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={isProcessing || isPaymentUnderReview}
                    onClick={() => void handleAbandon()}
                  >
                    {abandonMutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <XCircle className="size-3.5" />
                    )}
                    Đóng phiên không thu tiền
                  </Button>
                </div>
              </div>
            )}

            {formError ? (
              <p className="mt-3 text-xs font-medium text-destructive" role="alert">
                {formError}
              </p>
            ) : null}

            <DialogFooter className="mt-4 gap-2 sm:gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
                Đóng
              </Button>
              {bill && !isClosed && !billQuery.isError ? (
                <Button type="submit" disabled={!canConfirm}>
                  {confirmPaymentMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-4" />
                  )}
                  {paymentMethod === 'VIETQR'
                    ? 'Xác nhận chuyển khoản & đóng phiên'
                    : 'Xác nhận thanh toán & đóng phiên'}
                </Button>
              ) : null}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AbandonConfirmDialog />
    </>
  )
}
