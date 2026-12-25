import CloseShiftDialog from '@/app/manage/cashier-shifts/_components/close-shift-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { formatSessionDuration } from '@/lib/utils/order'
import type { CashierShiftPendingSepayType, CashierShiftType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { useState } from 'react'

interface CurrentShiftCardProps {
  shift: CashierShiftType
  pendingSepay: CashierShiftPendingSepayType
  isRefreshing: boolean
  onRefresh: () => void
}

export default function CurrentShiftCard({ shift, pendingSepay, isRefreshing, onRefresh }: CurrentShiftCardProps) {
  const [closeDialogOpen, setCloseDialogOpen] = useState(false)

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg">Ca thu ngân đang mở</CardTitle>
              <CardDescription>
                Mở lúc {formatDateTimeToShortLocaleString(shift.openedAt)} bởi {shift.openedByName} · Đã mở{' '}
                {formatSessionDuration(shift.elapsedMinutes)}
              </CardDescription>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11"
                disabled={isRefreshing}
                onClick={onRefresh}
              >
                {isRefreshing ? <CircleNotchIcon className="size-4 animate-spin" /> : <ArrowsClockwiseIcon className="size-4" />}
                Làm mới
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-11"
                disabled={!shift.canClose}
                onClick={() => setCloseDialogOpen(true)}
              >
                <CheckCircleIcon className="size-4" />
                Chốt ca
              </Button>
            </div>
          </div>
          {!shift.canClose ? (
            <p className="text-xs text-muted-foreground">Chỉ {shift.openedByName} hoặc chủ quán được chốt ca này.</p>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:gap-8">
            <section className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-medium text-muted-foreground">Doanh thu trong ca</h3>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {shift.paymentCount.toLocaleString('vi-VN')} giao dịch
                </span>
              </div>
              <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                {formatCurrency(shift.totalRevenueVnd)}
              </p>
              <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <div className="flex items-center gap-1.5">
                  <dt className="text-muted-foreground">Tiền mặt</dt>
                  <dd className="font-medium text-foreground tabular-nums">{formatCurrency(shift.cashRevenueVnd)}</dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <dt className="text-muted-foreground">Chuyển khoản</dt>
                  <dd className="font-medium text-foreground tabular-nums">
                    {formatCurrency(shift.transferRevenueVnd)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">Tiền mặt khi chốt ca</h3>
              <div className="space-y-2">
                <dl className="space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Đầu ca</dt>
                    <dd className="font-medium text-foreground tabular-nums">{formatCurrency(shift.openingCashVnd)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Tiền mặt thực nhận</dt>
                    <dd className="font-medium text-foreground tabular-nums">{formatCurrency(shift.cashRevenueVnd)}</dd>
                  </div>
                </dl>
                <Separator className="bg-border/60" />
                <dl className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="font-medium text-foreground">Dự kiến khi chốt</dt>
                    <dd className="text-base font-semibold text-foreground tabular-nums">
                      {formatCurrency(shift.expectedCashVnd)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>

          {shift.isOverdue ? (
            <div
              role="status"
              className="flex gap-2 rounded-lg border border-status-warning-border bg-status-warning-surface px-3 py-2.5 text-xs leading-relaxed text-status-warning"
            >
              <ClockIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <div className="space-y-0.5">
                <p className="font-medium">Ca thu ngân đã mở quá hạn</p>
                <p>
                  Ca đã mở qua ngày hoặc kéo dài từ 16 giờ. Hãy kiểm đếm tiền mặt thực tế và chốt ca khi kết thúc; hệ
                  thống không tự động đóng ca.
                </p>
              </div>
            </div>
          ) : null}
          {pendingSepay.count > 0 ? (
            <div
              role="status"
              className="flex gap-2 rounded-lg border border-status-warning-border bg-status-warning-surface px-3 py-2.5 text-xs leading-relaxed text-status-warning"
            >
              <WarningIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                Có {pendingSepay.count.toLocaleString('vi-VN')} giao dịch SePay đang chờ xử lý (
                {formatCurrency(pendingSepay.amountVnd)}). Tiền đã về ngân hàng nhưng chưa được ghi nhận doanh thu cho
                tới khi phiên được xác nhận thanh toán. Khoản thực nhận sau đó được tính vào ca đang mở tại thời điểm
                xác nhận; nếu chốt ca này, hãy mở ca tiếp theo khi quán tiếp tục phục vụ.
              </p>
            </div>
          ) : null}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Chỉ gồm các khoản đã xác nhận từ lúc mở ca; báo cáo doanh thu theo ngày tính theo ngày xác nhận thanh toán.
          </p>
        </CardContent>
      </Card>
      {closeDialogOpen ? (
        <CloseShiftDialog open onOpenChange={setCloseDialogOpen} shift={shift} pendingSepay={pendingSepay} />
      ) : null}
    </>
  )
}
