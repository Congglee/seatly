import OrdersSkeleton from '@/app/guest/orders/_components/orders-skeleton'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { QrCode, RefreshCw } from 'lucide-react'

interface OrdersViewStateProps {
  state: 'loading' | 'missing-session' | 'error'
  errorMessage?: string | null
  onRetry?: () => void
}

export default function OrdersViewState({ state, errorMessage, onRetry }: OrdersViewStateProps) {
  if (state === 'loading') {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-5 pb-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
          <p className="text-sm text-muted-foreground">Đang tải các đợt món đã gửi...</p>
        </div>
        <OrdersSkeleton />
      </div>
    )
  }

  if (state === 'missing-session') {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-16">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon" className="size-12 rounded-xl">
              <QrCode />
            </EmptyMedia>
            <EmptyTitle>Phiên bàn đã kết thúc</EmptyTitle>
            <EmptyDescription>
              Không tìm thấy phiên phục vụ đang mở. Vui lòng quét lại mã QR trên bàn để bắt đầu hoặc tham gia phiên mới.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center justify-center px-4 py-16">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Không thể tải đơn hàng</EmptyTitle>
          <EmptyDescription>{errorMessage}</EmptyDescription>
        </EmptyHeader>
        {onRetry ? (
          <EmptyContent>
            <Button type="button" variant="outline" onClick={onRetry}>
              <RefreshCw data-icon="inline-start" />
              Thử lại
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  )
}
