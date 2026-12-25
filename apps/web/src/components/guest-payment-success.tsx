import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToTimeString } from '@/lib/utils/date'
import type { GuestPaymentResultPaymentType } from '@seatly/shared'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'

interface GuestPaymentSuccessProps {
  tableName: string
  guestDisplayName: string | null
  payment: GuestPaymentResultPaymentType
}

export default function GuestPaymentSuccess({ tableName, guestDisplayName, payment }: GuestPaymentSuccessProps) {
  const methodLabel = payment.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản VietQR'

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-10">
      <Card className="w-full border-status-success-border bg-status-success-surface/50 shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 p-6 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-status-success-surface text-status-success">
            <CheckCircleIcon className="size-9" weight="duotone" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Thanh toán thành công</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Cảm ơn bạn! Phiên phục vụ tại {tableName}
              {guestDisplayName ? ` · ${guestDisplayName}` : ''} đã được thanh toán và đóng.
            </p>
          </div>
          <p className="text-3xl font-bold tracking-tight text-status-success tabular-nums">
            {formatCurrency(payment.amountReceivedVnd)}
          </p>
          <dl className="w-full space-y-2 rounded-xl border border-border/60 bg-background/70 p-4 text-left text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Phương thức</dt>
              <dd className="font-medium text-foreground">{methodLabel}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Thời gian xác nhận</dt>
              <dd className="font-medium text-foreground">{formatDateTimeToTimeString(payment.confirmedAt)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Phiên bàn đã kết thúc. Nếu muốn tiếp tục, vui lòng quét mã QR trên bàn để mở phiên mới.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
