import { CancelOrderItemForm } from '@/app/manage/orders/_components/cancel-order-item-dialog'
import OrderStatusBadge from '@/components/order-status-badge'
import VietQrCode from '@/components/viet-qr-code'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { StaffRole } from '@/constants/auth'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString, formatDateTimeToTimeString } from '@/lib/utils/date'
import { getGuestDisplayLabel } from '@/lib/utils/order'
import { useAuth } from '@/providers/auth-provider'
import { useAbandonSessionMutation, useConfirmPaymentMutation, useSessionBillQuery } from '@/queries/use-checkout'
import { useUpdateStaffItemStatusMutation } from '@/queries/use-orders'
import { useEnsureSessionPaymentQrMutation, useSessionPaymentQrQuery } from '@/queries/use-vietqr'
import { MAX_VND_AMOUNT, type BillItemType, type PaymentMethod } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { MoneyIcon } from '@phosphor-icons/react/dist/csr/Money'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { ShieldWarningIcon } from '@phosphor-icons/react/dist/csr/ShieldWarning'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

type CheckoutStep = 'summary' | 'cancel-item' | 'abandon'

interface CheckoutSessionPanelProps {
  sessionId: string | null
  onClose: () => void
  closeLabel?: string
}

const getScrollContainer = () =>
  document.querySelector<HTMLElement>('[data-slot="dialog-content"], [data-slot="sheet-content"]')

export default function CheckoutSessionPanel({ sessionId, onClose, closeLabel = 'Đóng' }: CheckoutSessionPanelProps) {
  const { profile } = useAuth()
  const billQuery = useSessionBillQuery(sessionId)
  const confirmPaymentMutation = useConfirmPaymentMutation()
  const abandonMutation = useAbandonSessionMutation()
  const ensurePaymentQrMutation = useEnsureSessionPaymentQrMutation()
  const updateItemStatusMutation = useUpdateStaffItemStatusMutation()
  const [step, setStep] = useState<CheckoutStep>('summary')
  const [cancelTarget, setCancelTarget] = useState<BillItemType | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH')
  const [receivedState, setReceivedState] = useState<{ billKey: string | null; value: string }>({
    billKey: null,
    value: '',
  })
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const scrollTopRef = useRef(0)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const stepRef = useRef<HTMLDivElement | null>(null)
  const confirmInFlightRef = useRef(false)
  const abandonInFlightRef = useRef(false)
  const qrInFlightRef = useRef(false)
  const cancelInFlightRef = useRef(false)
  const paymentQrQuery = useSessionPaymentQrQuery(
    sessionId,
    paymentMethod === 'VIETQR' && (billQuery.data?.settlementStatus ?? 'UNCONFIRMED') === 'UNCONFIRMED',
  )
  const { refetch: refetchBill } = billQuery
  const { refetch: refetchPaymentQr } = paymentQrQuery

  const bill = billQuery.data
  const billKey =
    bill && sessionId && bill.sessionId === sessionId
      ? `${bill.sessionId}:${bill.billVersion}:${bill.amountDueVnd}`
      : null
  const settlementStatus = bill?.settlementStatus ?? 'UNCONFIRMED'
  const isPaymentUnderReview = settlementStatus === 'WAITING_SERVICE' || settlementStatus === 'REVIEW'
  const isOwner = profile.role === StaffRole.OWNER
  const activeQr =
    paymentQrQuery.isFetching || paymentQrQuery.isError || settlementStatus !== 'UNCONFIRMED'
      ? null
      : (paymentQrQuery.data?.qr ?? null)

  useEffect(() => {
    setStep('summary')
    setCancelTarget(null)
  }, [sessionId])

  useEffect(() => {
    // Reset the manual form when the session or bill changes, but keep edits on background refetches.
    setPaymentMethod('CASH')
    setReceivedState({ billKey, value: '' })
    setNote('')
    setFormError(null)
  }, [billKey])

  useEffect(() => {
    if (!sessionId) return

    void refetchBill()
  }, [sessionId, refetchBill])

  useEffect(() => {
    if (step === 'summary') return

    const frame = window.requestAnimationFrame(() => {
      const container = stepRef.current
      if (!container || container.contains(document.activeElement)) return
      container.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [step])

  useEffect(() => {
    if (!sessionId || paymentMethod !== 'VIETQR' || settlementStatus !== 'UNCONFIRMED') return

    void refetchPaymentQr()
  }, [sessionId, paymentMethod, settlementStatus, refetchPaymentQr])

  const receivedInput = billKey && receivedState.billKey === billKey ? receivedState.value : ''
  const setReceivedInput = (value: string) => {
    if (!billKey) return
    setReceivedState({ billKey, value })
  }
  const parsedReceived = receivedInput === '' ? null : Number(receivedInput)
  const isReceivedValid =
    parsedReceived !== null &&
    Number.isSafeInteger(parsedReceived) &&
    parsedReceived >= 0 &&
    parsedReceived <= MAX_VND_AMOUNT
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
    confirmPaymentMutation.isPending ||
    abandonMutation.isPending ||
    ensurePaymentQrMutation.isPending ||
    updateItemStatusMutation.isPending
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
  const receivedDescriptionId =
    receivedInput !== '' && !isReceivedValid
      ? 'checkout-received-error'
      : reconciliation
        ? 'checkout-reconciliation-summary'
        : undefined

  const rememberView = () => {
    scrollTopRef.current = getScrollContainer()?.scrollTop ?? 0
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }

  const openStep = (nextStep: CheckoutStep, item?: BillItemType) => {
    rememberView()
    if (item) setCancelTarget(item)
    setFormError(null)
    setStep(nextStep)
  }

  const returnToSummary = () => {
    setStep('summary')
    setCancelTarget(null)
    window.requestAnimationFrame(() => {
      const container = getScrollContainer()
      if (container) container.scrollTop = scrollTopRef.current
      previousFocusRef.current?.focus()
    })
  }

  const handleConfirmPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!bill || !canConfirm || parsedReceived === null || confirmInFlightRef.current) return

    confirmInFlightRef.current = true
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
      onClose()
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void billQuery.refetch()
    } finally {
      confirmInFlightRef.current = false
    }
  }

  const handleEnsurePaymentQr = async () => {
    if (!bill || isProcessing || qrInFlightRef.current) return

    qrInFlightRef.current = true
    setFormError(null)

    try {
      await ensurePaymentQrMutation.mutateAsync(bill.sessionId)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void paymentQrQuery.refetch()
    } finally {
      qrInFlightRef.current = false
    }
  }

  const handleAbandon = async () => {
    if (!bill || isProcessing || isPaymentUnderReview || abandonInFlightRef.current) return

    abandonInFlightRef.current = true
    setFormError(null)

    try {
      await abandonMutation.mutateAsync(bill.sessionId)
      toast.success('Đã đóng phiên không thanh toán')
      onClose()
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void billQuery.refetch()
    } finally {
      abandonInFlightRef.current = false
    }
  }

  const handleCancelItemSubmit = async (cancelNote: string) => {
    if (!cancelTarget || cancelInFlightRef.current) return

    cancelInFlightRef.current = true
    try {
      await updateItemStatusMutation.mutateAsync({
        itemId: cancelTarget.id,
        body: { status: 'CANCELLED', note: cancelNote },
      })
      await billQuery.refetch()
      toast.success('Đã huỷ món')
    } catch (error) {
      await billQuery.refetch()
      throw error
    } finally {
      cancelInFlightRef.current = false
    }
  }

  return (
    <div className="@container space-y-4">
      {(billQuery.isLoading || billQuery.isFetching) && !bill ? (
        <div className="space-y-3">
          <Skeleton className="h-5 w-52" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : billQuery.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon />
          <AlertTitle>Không thể tải hóa đơn</AlertTitle>
          <AlertDescription>{getApiErrorMessage(billQuery.error)}</AlertDescription>
          <div className="col-start-2 mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 gap-1.5 rounded-lg px-3 text-xs"
              onClick={() => void billQuery.refetch()}
            >
              <ArrowsClockwiseIcon className="size-3.5" />
              Thử lại
            </Button>
          </div>
        </Alert>
      ) : !bill ? (
        <Alert variant="destructive">
          <WarningCircleIcon />
          <AlertTitle>Không tìm thấy phiên</AlertTitle>
          <AlertDescription>Phiên phục vụ không tồn tại hoặc không thuộc quán này.</AlertDescription>
        </Alert>
      ) : isClosed ? (
        <Alert>
          <WarningCircleIcon />
          <AlertTitle>Phiên đã đóng</AlertTitle>
          <AlertDescription>Phiên này vừa được đóng. Không thể thanh toán thêm.</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className={cn('space-y-4', step !== 'summary' && 'hidden')} aria-hidden={step !== 'summary'}>
            <p className="text-sm text-muted-foreground">
              {contextLabel} · Mở lúc {formatDateTimeToShortLocaleString(bill.openedAt)}
            </p>

            {settlementStatus === 'WAITING_SERVICE' ? (
              <Alert className="border-status-success-border bg-status-success-surface text-status-success">
                <ClockIcon />
                <AlertTitle>Đã nhận đủ tiền, đang chờ giao đủ món</AlertTitle>
                <AlertDescription className="text-status-success/90">
                  Hệ thống đã ghi nhận giao dịch chuyển khoản. Bàn đang tạm khóa gọi thêm. Khi nhân viên giao món cuối
                  cùng, phiên sẽ tự động hoàn tất nếu giao dịch vẫn khớp. Không thu thêm tiền tại bàn này.
                </AlertDescription>
              </Alert>
            ) : settlementStatus === 'REVIEW' ? (
              <Alert className="border-status-danger-border bg-status-danger-surface text-status-danger">
                <ShieldWarningIcon />
                <AlertTitle>Giao dịch cần chủ quán đối soát</AlertTitle>
                <AlertDescription className="space-y-2 text-status-danger/90">
                  <p>Không thu thêm tiền hoặc đóng phiên cho tới khi chủ quán xử lý xong giao dịch chuyển khoản.</p>
                  {isOwner ? (
                    <Button asChild type="button" variant="outline" size="sm" className="h-11 gap-1.5">
                      <Link href="/manage/payment-reviews">Mở trang đối soát</Link>
                    </Button>
                  ) : (
                    <p>Vui lòng báo chủ quán xử lý tại mục Đối soát giao dịch.</p>
                  )}
                </AlertDescription>
              </Alert>
            ) : bill.unservedItemCount > 0 ? (
              <Alert className="border-status-warning-border bg-status-warning-surface text-status-warning">
                <WarningIcon />
                <AlertTitle>Còn {bill.unservedItemCount} món chưa giao</AlertTitle>
                <AlertDescription className="text-status-warning/90">
                  Bạn có thể huỷ món có lý do hoặc vẫn tính vào hóa đơn trước khi xác nhận thanh toán.
                </AlertDescription>
              </Alert>
            ) : null}

            {hasUnresolvedPendingTransfer && pendingTransfer ? (
              <Alert className="border-status-info-border bg-status-info-surface text-status-info">
                <WarningCircleIcon />
                <AlertTitle>Khách đã báo chuyển khoản cho hóa đơn trước</AlertTitle>
                <AlertDescription className="text-status-info/90">
                  {formatCurrency(pendingTransfer.amountVnd)} lúc{' '}
                  {formatDateTimeToTimeString(pendingTransfer.transferReportedAt)}. Vui lòng đối chiếu số tiền thực nhận
                  theo hóa đơn hiện tại trước khi xác nhận thanh toán.
                </AlertDescription>
              </Alert>
            ) : null}

            <form onSubmit={(event) => void handleConfirmPayment(event)} noValidate className="space-y-4">
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-medium text-muted-foreground">Món trong hóa đơn</h3>
                  <p className="text-sm text-muted-foreground">
                    Tổng phải thu{' '}
                    <span className="text-base font-semibold text-foreground tabular-nums">
                      {formatCurrency(bill.amountDueVnd)}
                    </span>
                  </p>
                </div>
                {bill.items.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Phiên chưa có món nào để tính tiền.</p>
                ) : (
                  <div className="-mx-2 max-h-64 divide-y divide-border/60 overflow-y-auto md:-mx-3">
                    {bill.items.map((item) => (
                      <div
                        key={item.id}
                        className={cn(
                          'flex items-start gap-3 px-2 py-2.5 md:px-3',
                          item.isUnserved && 'rounded-md bg-status-warning-surface/50',
                        )}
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
                              onClick={() => openStep('cancel-item', item)}
                            >
                              <XCircleIcon className="size-3.5" />
                              Huỷ món
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <Separator className="bg-border/60" />

              <section className="space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground">Phương thức thanh toán</h3>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'h-11 justify-center gap-2',
                      paymentMethod === 'CASH' &&
                        'border-primary/60 bg-primary/10 font-semibold text-foreground hover:bg-primary/15',
                    )}
                    aria-pressed={paymentMethod === 'CASH'}
                    disabled={isProcessing || isPaymentUnderReview}
                    onClick={() => setPaymentMethod('CASH')}
                  >
                    <MoneyIcon className="size-4" />
                    Tiền mặt
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'h-11 justify-center gap-2',
                      paymentMethod === 'VIETQR' &&
                        'border-primary/60 bg-primary/10 font-semibold text-foreground hover:bg-primary/15',
                    )}
                    aria-pressed={paymentMethod === 'VIETQR'}
                    disabled={isProcessing || isPaymentUnderReview}
                    onClick={() => setPaymentMethod('VIETQR')}
                  >
                    <QrCodeIcon className="size-4" />
                    VietQR
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {paymentMethod === 'CASH'
                    ? 'Nhập số tiền thực nhận và xác nhận sau khi đã đếm tiền.'
                    : 'Cho khách quét mã QR, chờ khách báo chuyển khoản rồi đối chiếu trước khi xác nhận.'}
                </p>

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
                          className="h-11 gap-1.5 rounded-lg px-3 text-xs"
                          onClick={() => void paymentQrQuery.refetch()}
                        >
                          <ArrowsClockwiseIcon className="size-3.5" />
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
                            <span className="font-mono font-semibold text-foreground">{activeQr.paymentReference}</span>
                          </p>
                        </div>
                        {activeQr.transferReportedAt ? (
                          <div className="w-full rounded-lg border border-status-info-border bg-status-info-surface px-3 py-2 text-left text-xs leading-relaxed text-status-info">
                            Khách đã báo chuyển khoản lúc {formatDateTimeToTimeString(activeQr.transferReportedAt)}. Vui
                            lòng đối chiếu ứng dụng ngân hàng trước khi xác nhận.
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            Chưa có báo chuyển khoản từ khách. Mã QR cũng hiển thị trên màn hình của khách.
                          </p>
                        )}
                      </div>
                    ) : hasUnresolvedPendingTransfer && pendingTransfer ? (
                      <p className="text-center text-xs text-muted-foreground">
                        Khách đã báo chuyển khoản cho hóa đơn trước. Vui lòng đối chiếu số tiền thực nhận và xác nhận
                        thanh toán; không tạo mã QR mới cho tới khi xử lý xong.
                      </p>
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-center">
                        <p className="text-xs text-muted-foreground">
                          {activeQr
                            ? 'Mã QR hiện tại không khớp với hóa đơn mới. Hãy tạo lại mã QR.'
                            : 'Chưa có mã QR cho hóa đơn hiện tại.'}
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-11 gap-1.5"
                          disabled={ensurePaymentQrMutation.isPending}
                          onClick={() => void handleEnsurePaymentQr()}
                        >
                          {ensurePaymentQrMutation.isPending ? (
                            <CircleNotchIcon className="size-3.5 animate-spin" />
                          ) : (
                            <QrCodeIcon className="size-3.5" />
                          )}
                          {activeQr ? 'Tạo lại mã QR' : 'Tạo mã QR VietQR'}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : null}
              </section>

              <Separator className="bg-border/60" />

              <section className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="checkout-received-amount" className="text-sm font-medium">
                    Số tiền thực nhận
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-11 shrink-0 px-3 text-xs text-muted-foreground"
                    disabled={isProcessing || isPaymentUnderReview}
                    onClick={() => setReceivedInput(String(bill.amountDueVnd))}
                  >
                    Đã kiểm tra, nhận đủ
                  </Button>
                </div>
                <Input
                  id="checkout-received-amount"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Nhập số tiền đã nhận"
                  value={receivedInput}
                  onChange={(event) => setReceivedInput(event.target.value.replace(/\D/g, ''))}
                  disabled={isProcessing || isPaymentUnderReview}
                  className="h-11 font-semibold tabular-nums"
                  aria-invalid={receivedInput !== '' && !isReceivedValid}
                  aria-describedby={receivedDescriptionId}
                />

                {reconciliation ? (
                  <div
                    id="checkout-reconciliation-summary"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Badge
                        variant={reconciliation === 'EXACT' ? 'success' : 'warning'}
                        className="px-1.5 font-medium"
                      >
                        {reconciliation === 'EXACT'
                          ? 'Thực nhận đủ'
                          : reconciliation === 'UNDERPAID'
                            ? 'Thực nhận thiếu'
                            : 'Thực nhận thừa'}
                      </Badge>
                      {reconciliation === 'EXACT' ? (
                        <span className="text-muted-foreground">Khớp số tiền phải thu</span>
                      ) : (
                        <span className="text-muted-foreground">
                          Chênh lệch {formatCurrency(differenceVnd)}{' '}
                          {reconciliation === 'UNDERPAID' ? 'còn thiếu' : 'thừa'}
                        </span>
                      )}
                    </div>
                    {reconciliation === 'EXACT' ? null : (
                      <span className="text-xs font-medium text-status-warning">Cần nhập lý do</span>
                    )}
                  </div>
                ) : receivedInput !== '' ? (
                  <p id="checkout-received-error" className="text-xs text-destructive" role="alert">
                    Số tiền thực nhận không hợp lệ.
                  </p>
                ) : null}

                {noteRequired ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="checkout-reconciliation-note" className="text-xs font-medium">
                      Lý do chênh lệch {reconciliation === 'UNDERPAID' ? 'thiếu tiền' : 'thừa tiền'}{' '}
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
                      <span>Bắt buộc nhập lý do khi thực nhận khác phải thu.</span>
                      <span className="tabular-nums">{note.length}/200</span>
                    </div>
                  </div>
                ) : null}
              </section>

              {formError ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}

              <div className="grid grid-cols-1 gap-2 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-full min-h-[52px] w-full gap-1 border border-destructive/20 bg-destructive/10 px-1.5 py-1.5 text-center text-[13px] leading-snug whitespace-normal text-status-danger hover:bg-destructive/20 hover:text-status-danger"
                  disabled={isProcessing || isPaymentUnderReview}
                  onClick={() => openStep('abandon')}
                >
                  <XCircleIcon className="size-4" />
                  Đóng phiên không thu tiền
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-full min-h-[52px] w-full px-1.5 py-1.5 text-center text-[13px] leading-snug whitespace-normal"
                  onClick={onClose}
                  disabled={isProcessing}
                >
                  {closeLabel}
                </Button>
                <Button
                  type="submit"
                  className="h-full min-h-[52px] w-full gap-1 px-1.5 py-1.5 text-center text-[13px] leading-snug whitespace-normal"
                  disabled={!canConfirm}
                >
                  {confirmPaymentMutation.isPending ? (
                    <CircleNotchIcon className="size-4 animate-spin" />
                  ) : (
                    <CheckCircleIcon className="size-4" />
                  )}
                  {paymentMethod === 'VIETQR'
                    ? 'Xác nhận chuyển khoản & đóng phiên'
                    : 'Xác nhận thanh toán & đóng phiên'}
                </Button>
              </div>
            </form>
          </div>

          {step === 'cancel-item' && cancelTarget ? (
            <div ref={stepRef} tabIndex={-1} className="space-y-4 focus:outline-none">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-foreground">Huỷ món trong hóa đơn</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {contextLabel} · {cancelTarget.nameSnapshot} ×{cancelTarget.quantity}. Món đã được bếp nhận sẽ ghi
                  nhận huỷ có lý do trong lịch sử.
                </p>
              </div>
              <CancelOrderItemForm
                item={cancelTarget}
                onSubmit={handleCancelItemSubmit}
                onBack={returnToSummary}
                onSuccess={returnToSummary}
              />
            </div>
          ) : null}

          {step === 'abandon' ? (
            <div ref={stepRef} tabIndex={-1} className="space-y-4 focus:outline-none">
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-foreground">Đóng phiên không thu tiền?</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {contextLabel} · Hóa đơn {formatCurrency(bill.amountDueVnd)} sẽ đóng với lý do khách bỏ về và không
                  ghi nhận doanh thu. Hóa đơn vẫn được lưu cho báo cáo.
                </p>
              </div>
              {formError ? (
                <Alert variant="destructive">
                  <WarningCircleIcon />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              ) : null}
              <div className="flex flex-col-reverse gap-2 @md:flex-row @md:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={returnToSummary}
                  disabled={isProcessing}
                >
                  Giữ phiên
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="h-11"
                  disabled={isProcessing || isPaymentUnderReview}
                  onClick={() => void handleAbandon()}
                >
                  {abandonMutation.isPending ? (
                    <CircleNotchIcon className="size-4 animate-spin" />
                  ) : (
                    <XCircleIcon className="size-4" />
                  )}
                  Đóng không thu
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
