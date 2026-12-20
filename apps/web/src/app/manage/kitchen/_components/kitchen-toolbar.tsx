import { Button } from '@/components/ui/button'
import type { RealtimeConnectionStatus } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import { RefreshCw, Wifi, WifiOff } from 'lucide-react'

interface KitchenToolbarProps {
  realtimeStatus: RealtimeConnectionStatus
  isFetching: boolean
  onRefresh: () => void
}

export default function KitchenToolbar({ realtimeStatus, isFetching, onRefresh }: KitchenToolbarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">
          Hàng đợi sắp theo hạn hoàn thành. Món mới sẽ tự cập nhật khi bếp đang kết nối.
        </p>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
            realtimeStatus === 'connected'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : realtimeStatus === 'connecting'
                ? 'border-border bg-muted/50 text-muted-foreground'
                : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
          )}
        >
          {realtimeStatus === 'connected' ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
          {realtimeStatus === 'connected'
            ? 'Đang cập nhật trực tiếp'
            : realtimeStatus === 'connecting'
              ? 'Đang kết nối...'
              : 'Mất kết nối · đang thử lại'}
        </span>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={isFetching}>
        <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} />
        Tải lại hàng đợi
      </Button>
    </div>
  )
}
