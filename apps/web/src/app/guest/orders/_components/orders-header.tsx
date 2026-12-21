import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { RealtimeConnectionStatus } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import type { SessionDetailType } from '@seatly/shared'
import { Plus } from 'lucide-react'
import Link from 'next/link'

interface OrdersHeaderProps {
  session: SessionDetailType
  hasOrders: boolean
  hasSummary: boolean
  realtimeStatus: RealtimeConnectionStatus
}

export default function OrdersHeader({ session, hasOrders, hasSummary, realtimeStatus }: OrdersHeaderProps) {
  const connectionLabel =
    realtimeStatus === 'connected'
      ? 'Trực tiếp'
      : realtimeStatus === 'connecting'
        ? 'Đang kết nối'
        : 'Mất kết nối · đang thử lại'

  return (
    <div className="mx-auto w-full max-w-lg px-4 pt-5 pb-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
            {hasOrders ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-medium',
                  realtimeStatus === 'connected'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-800 dark:text-amber-400',
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    realtimeStatus === 'connected'
                      ? 'bg-emerald-500'
                      : realtimeStatus === 'connecting'
                        ? 'animate-pulse bg-amber-400'
                        : 'bg-amber-500',
                  )}
                />
                {connectionLabel}
              </span>
            ) : null}
          </div>
          <p className="text-sm leading-relaxed wrap-anywhere text-muted-foreground">
            {session.guestDisplayName || session.table.name} · Bàn đã mở {session.elapsedMinutes} phút
          </p>
        </div>
        {session.orderingPaused ? (
          <Badge variant="outline" className="shrink-0 border-amber-500/30 px-2.5 py-1 text-xs font-medium">
            Tạm khóa gọi thêm
          </Badge>
        ) : hasOrders && !hasSummary ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-11 shrink-0 gap-1.5 rounded-xl border-border/60 px-2.5 text-xs font-medium"
          >
            <Link href="/guest/menu">
              <Plus className="size-3.5" strokeWidth={2} />
              Thêm món
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
