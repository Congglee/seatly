import CloseShiftDialog from '@/app/manage/cashier-shifts/_components/close-shift-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { formatSessionDuration } from '@/lib/utils/order'
import type { CashierShiftPendingSepayType, CashierShiftType } from '@seatly/shared'
import { AlertTriangle, CheckCircle2, Clock, Loader2, RefreshCw } from 'lucide-react'
import { useState } from 'react'

interface CurrentShiftCardProps {
  shift: CashierShiftType
  pendingSepay: CashierShiftPendingSepayType
  isRefreshing: boolean
  onRefresh: () => void
}

export default function CurrentShiftCard({ shift, pendingSepay, isRefreshing, onRefresh }: CurrentShiftCardProps) {
  const [closeDialogOpen, setCloseDialogOpen] = useState(false)
  const metrics = [
    {
      label: 'Tiền mặt đầu ca',
      value: formatCurrency(shift.openingCashVnd),
      hint: 'Ghi nhận khi mở ca',
    },
    {
      label: 'Tiền mặt đã thu',
      value: formatCurrency(shift.cashRevenueVnd),
      hint: `${shift.paymentCount.toLocaleString('vi-VN')} giao dịch đã xác nhận`,
    },
    {
      label: 'Chuyển khoản đã thu',
      value: formatCurrency(shift.transferRevenueVnd),
      hint: 'Tính theo số tiền thực nhận',
    },
    {
      label: 'Tổng doanh thu ca',
      value: formatCurrency(shift.totalRevenueVnd),
      hint: 'Chưa gồm tiền mặt đầu ca',
    },
    {
      label: 'Tiền mặt dự kiến',
      value: formatCurrency(shift.expectedCashVnd),
      hint: 'Đầu ca + tiền mặt đã thu',
    },
  ]

  return (
    <>
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">Ca thu ngân đang mở</CardTitle>
                <Badge
                  variant="outline"
                  className="border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                >
                  Đang mở
                </Badge>
              </div>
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
                {isRefreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                Làm mới
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-11"
                disabled={!shift.canClose}
                onClick={() => setCloseDialogOpen(true)}
              >
                <CheckCircle2 className="size-4" />
                Chốt ca
              </Button>
            </div>
          </div>
          {!shift.canClose ? (
            <p className="text-xs text-muted-foreground">Chỉ {shift.openedByName} hoặc chủ quán được chốt ca này.</p>
          ) : null}
        </CardHeader>
        <CardContent>
          <dl className="grid gap-px overflow-hidden rounded-lg border border-border/70 bg-border sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className={cn(
                  'bg-card p-4',
                  index === metrics.length - 1 && 'sm:col-span-2 lg:col-span-2 xl:col-span-1',
                )}
              >
                <dt className="text-sm font-medium text-muted-foreground">{metric.label}</dt>
                <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">{metric.value}</dd>
                <dd className="mt-1 text-xs leading-relaxed text-muted-foreground">{metric.hint}</dd>
              </div>
            ))}
          </dl>
          {shift.isOverdue ? (
            <div
              role="status"
              className="mt-3 flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200"
            >
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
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
              className="mt-3 flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                Có {pendingSepay.count.toLocaleString('vi-VN')} giao dịch SePay đang chờ xử lý (
                {formatCurrency(pendingSepay.amountVnd)}). Tiền đã về ngân hàng nhưng chưa được ghi nhận doanh thu cho
                tới khi phiên được xác nhận thanh toán. Khoản thu sau đó được tính vào ca đang mở tại thời điểm xác
                nhận; nếu chốt ca này, hãy mở ca tiếp theo khi quán tiếp tục phục vụ.
              </p>
            </div>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Số liệu được cập nhật theo các khoản thanh toán đã xác nhận kể từ lúc mở ca. Khi chốt ca, hệ thống lưu lại
            bản chốt tại thời điểm đó; báo cáo doanh thu theo ngày vẫn tính riêng theo ngày xác nhận thanh toán.
          </p>
        </CardContent>
      </Card>
      {closeDialogOpen ? (
        <CloseShiftDialog open onOpenChange={setCloseDialogOpen} shift={shift} pendingSepay={pendingSepay} />
      ) : null}
    </>
  )
}
