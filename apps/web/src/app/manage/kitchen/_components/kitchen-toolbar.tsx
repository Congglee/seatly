import { Button } from '@/components/ui/button'
import type { RealtimeConnectionStatus } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { WifiHighIcon } from '@phosphor-icons/react/dist/csr/WifiHigh'
import { WifiSlashIcon } from '@phosphor-icons/react/dist/csr/WifiSlash'

interface KitchenToolbarProps {
  realtimeStatus: RealtimeConnectionStatus
  isFetching: boolean
  onRefresh: () => void
}

export default function KitchenToolbar({ realtimeStatus, isFetching, onRefresh }: KitchenToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        role="status"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
          realtimeStatus === 'connected'
            ? 'border-status-success-border bg-status-success-surface text-status-success'
            : realtimeStatus === 'connecting'
              ? 'border-border bg-muted/50 text-muted-foreground'
              : 'border-status-warning-border bg-status-warning-surface text-status-warning',
        )}
      >
        {realtimeStatus === 'connected' ? <WifiHighIcon className="size-3.5" /> : <WifiSlashIcon className="size-3.5" />}
        {realtimeStatus === 'connected'
          ? 'Đang cập nhật trực tiếp'
          : realtimeStatus === 'connecting'
            ? 'Đang kết nối...'
            : 'Mất kết nối · đang thử lại'}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label="Tải lại hàng đợi"
        onClick={onRefresh}
        disabled={isFetching}
      >
        <ArrowsClockwiseIcon className={cn('size-3.5', isFetching && 'animate-spin')} />
      </Button>
    </div>
  )
}
