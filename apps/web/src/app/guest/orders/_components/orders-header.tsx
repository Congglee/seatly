import { Button } from '@/components/ui/button'
import type { RealtimeConnectionStatus } from '@/hooks/use-order-realtime'
import { cn } from '@/lib/utils'
import type { GuestTabDetailType } from '@seatly/shared'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import Link from 'next/link'

interface OrdersHeaderProps {
  session: GuestTabDetailType['session']
  tab: GuestTabDetailType['tab']
  hasOrders: boolean
  hasSummary: boolean
  realtimeStatus: RealtimeConnectionStatus
}

export default function OrdersHeader({ session, tab, hasOrders, hasSummary, realtimeStatus }: OrdersHeaderProps) {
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
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Đơn của nhóm</h1>
            {hasOrders ? (
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-medium',
                  realtimeStatus === 'connected' ? 'text-status-success' : 'text-status-warning',
                )}
              >
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    realtimeStatus === 'connected'
                      ? 'bg-status-success'
                      : realtimeStatus === 'connecting'
                        ? 'animate-pulse bg-status-warning'
                        : 'bg-status-warning',
                  )}
                />
                {connectionLabel}
              </span>
            ) : null}
          </div>
          <p className="text-sm leading-relaxed wrap-anywhere text-muted-foreground">
            {session.table.name} · {tab.label} · Đã mở {session.elapsedMinutes} phút
          </p>
        </div>
        {!tab.orderingPaused && hasOrders && !hasSummary ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-11 shrink-0 gap-1.5 rounded-xl border-border/60 px-2.5 text-xs font-medium"
          >
            <Link href="/guest/menu">
              <PlusIcon className="size-3.5" weight="regular" />
              Thêm món
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
