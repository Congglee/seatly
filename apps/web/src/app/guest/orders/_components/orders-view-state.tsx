import OrdersSkeleton from '@/app/guest/orders/_components/orders-skeleton'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'

interface OrdersViewStateProps {
  state: 'loading' | 'missing-session' | 'error'
  errorMessage?: string | null
  onRetry?: () => void
}

export default function OrdersViewState({ state, errorMessage, onRetry }: OrdersViewStateProps) {
  if (state === 'loading') {
    return (
      <div
        className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 pt-5 pb-8"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="sr-only">Đang tải đơn hàng...</span>
        <div className="flex flex-col gap-2">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
          <Skeleton className="h-4 w-44" />
        </div>
        <OrdersSkeleton />
      </div>
    )
  }

  if (state === 'missing-session') {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16">
        <h1 className="mb-4 self-start text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon" className="size-12 rounded-xl">
              <QrCodeIcon weight="duotone" />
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
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16">
      <h1 className="mb-4 self-start text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Không thể tải đơn hàng</EmptyTitle>
          <EmptyDescription>{errorMessage}</EmptyDescription>
        </EmptyHeader>
        {onRetry ? (
          <EmptyContent>
            <Button type="button" variant="outline" className="h-11" onClick={onRetry}>
              <ArrowsClockwiseIcon data-icon="inline-start" />
              Thử lại
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  )
}
