import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getCashDifferenceBadgeVariant, getCashDifferenceKind, getCashDifferenceLabel } from '@/lib/utils/cashier-shift'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { formatSessionDuration } from '@/lib/utils/order'
import { useCloseCashierShiftMutation } from '@/queries/use-cashier-shifts'
import { MAX_VND_AMOUNT, type CashierShiftPendingSepayType, type CashierShiftType } from '@seatly/shared'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

interface CloseShiftDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shift: CashierShiftType
  pendingSepay: CashierShiftPendingSepayType
}

export default function CloseShiftDialog({ open, onOpenChange, shift, pendingSepay }: CloseShiftDialogProps) {
  const closeShiftMutation = useCloseCashierShiftMutation()
  const [countedInput, setCountedInput] = useState('')
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    setCountedInput('')
    setReason('')
    setFormError(null)
  }, [open, shift.id])

  const parsedCounted = countedInput === '' ? null : Number(countedInput)
  const isCountedValid =
    parsedCounted !== null &&
    Number.isSafeInteger(parsedCounted) &&
    parsedCounted >= 0 &&
    parsedCounted <= MAX_VND_AMOUNT
  const differenceVnd = isCountedValid && parsedCounted !== null ? parsedCounted - shift.expectedCashVnd : null
  const differenceKind = getCashDifferenceKind(differenceVnd)
  const reasonRequired = differenceKind === 'SHORT' || differenceKind === 'OVER'
  const trimmedReason = reason.trim()
  const canSubmit = isCountedValid && !closeShiftMutation.isPending && (!reasonRequired || trimmedReason.length > 0)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canSubmit || parsedCounted === null) return

    setFormError(null)

    try {
      await closeShiftMutation.mutateAsync({
        shiftId: shift.id,
        body: {
          countedCashVnd: parsedCounted,
          ...(reasonRequired ? { differenceReason: trimmedReason } : {}),
        },
      })
      toast.success('Đã chốt ca thu ngân')
      onOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-lg">
        <form noValidate onSubmit={(event) => void handleSubmit(event)}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>Chốt ca thu ngân</DialogTitle>
            <DialogDescription>
              {shift.openedByName} · Mở lúc {formatDateTimeToShortLocaleString(shift.openedAt)} · Đã mở{' '}
              {formatSessionDuration(shift.elapsedMinutes)}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Tiền mặt khi chốt ca</p>
              <div className="space-y-2">
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Tiền mặt đầu ca</dt>
                    <dd className="font-medium tabular-nums">{formatCurrency(shift.openingCashVnd)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Tiền mặt thực nhận</dt>
                    <dd className="font-medium tabular-nums">{formatCurrency(shift.cashRevenueVnd)}</dd>
                  </div>
                </dl>
                <Separator className="bg-border/60" />
                <dl>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="font-medium text-foreground">Tiền mặt dự kiến</dt>
                    <dd className="text-lg font-semibold tabular-nums">{formatCurrency(shift.expectedCashVnd)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            {shift.isOverdue ? (
              <div
                role="status"
                className="flex gap-2 rounded-lg border border-status-warning-border bg-status-warning-surface px-3 py-2.5 text-xs leading-relaxed text-status-warning"
              >
                <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <div className="space-y-0.5">
                  <p className="font-medium">Ca đã mở quá hạn</p>
                  <p>
                    Ca đã mở qua ngày hoặc kéo dài từ 16 giờ. Hãy kiểm đếm tiền mặt thực tế trước khi chốt ca; hệ thống
                    không tự động đóng ca.
                  </p>
                </div>
              </div>
            ) : null}

            {pendingSepay.count > 0 ? (
              <div className="flex gap-2 rounded-lg border border-status-warning-border bg-status-warning-surface px-3 py-2.5 text-xs leading-relaxed text-status-warning">
                <WarningIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                <p>
                  Có {pendingSepay.count.toLocaleString('vi-VN')} giao dịch SePay đang chờ xử lý (
                  {formatCurrency(pendingSepay.amountVnd)}). Các khoản này chưa được tính vào bản chốt ca hiện tại. Sau
                  khi phiên được xác nhận thanh toán, khoản thực nhận được tính vào ca đang mở tại thời điểm xác nhận;
                  hãy mở ca tiếp theo nếu quán tiếp tục phục vụ.
                </p>
              </div>
            ) : null}

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="cashier-shift-counted-cash" className="text-sm font-medium">
                  Tiền mặt kiểm đếm cuối ca
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-11 px-3 text-muted-foreground"
                  disabled={closeShiftMutation.isPending}
                  onClick={() => setCountedInput(String(shift.expectedCashVnd))}
                >
                  Dùng tiền mặt dự kiến
                </Button>
              </div>
              <Input
                id="cashier-shift-counted-cash"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Nhập số tiền đã kiểm đếm"
                value={countedInput}
                onChange={(event) => setCountedInput(event.target.value.replace(/\D/g, '').slice(0, 10))}
                disabled={closeShiftMutation.isPending}
                className="h-11 font-semibold tabular-nums"
                aria-invalid={countedInput !== '' && !isCountedValid}
              />
            </div>

            {differenceKind ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant={getCashDifferenceBadgeVariant(differenceVnd)}>
                    {getCashDifferenceLabel(differenceVnd)}
                  </Badge>
                  {differenceKind === 'EXACT' ? (
                    <span className="text-muted-foreground">Tiền mặt kiểm đếm khớp với dự kiến</span>
                  ) : (
                    <span className="text-muted-foreground">
                      So với tiền mặt dự kiến {formatCurrency(shift.expectedCashVnd)}
                    </span>
                  )}
                </div>
                {reasonRequired ? (
                  <span className="text-xs font-medium text-status-warning">Cần nhập lý do</span>
                ) : null}
              </div>
            ) : countedInput !== '' ? (
              <p className="text-sm font-medium text-destructive" role="alert">
                Số tiền kiểm đếm không hợp lệ.
              </p>
            ) : null}

            {reasonRequired ? (
              <div className="space-y-1.5">
                <Label htmlFor="cashier-shift-difference-reason" className="text-xs font-medium">
                  Lý do chênh lệch <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="cashier-shift-difference-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={
                    differenceKind === 'SHORT'
                      ? 'Ví dụ: thiếu tiền do trả lại khách chưa ghi nhận...'
                      : 'Ví dụ: thừa tiền do khách không lấy tiền thối...'
                  }
                  maxLength={200}
                  rows={2}
                  disabled={closeShiftMutation.isPending}
                  className="resize-none"
                />
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Bắt buộc nhập lý do khi tiền mặt kiểm đếm lệch so với dự kiến.</span>
                  <span className="tabular-nums">{reason.length}/200</span>
                </div>
              </div>
            ) : null}

            {formError ? (
              <Alert variant="destructive">
                <WarningIcon />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter className="mt-4 gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => onOpenChange(false)}
              disabled={closeShiftMutation.isPending}
            >
              Hủy
            </Button>
            <Button type="submit" className="h-11" disabled={!canSubmit}>
              {closeShiftMutation.isPending ? (
                <CircleNotchIcon className="size-4 animate-spin" />
              ) : (
                <CheckCircleIcon className="size-4" />
              )}
              Xác nhận chốt ca
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
