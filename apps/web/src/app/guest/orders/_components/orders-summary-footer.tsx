import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils/currency'
import { ArrowRight, Receipt } from 'lucide-react'
import Link from 'next/link'

interface OrdersSummaryFooterProps {
  totalAmount: number
  itemCount: number
  orderingPaused: boolean
  waitingForService: boolean
}

export default function OrdersSummaryFooter({
  totalAmount,
  itemCount,
  orderingPaused,
  waitingForService,
}: OrdersSummaryFooterProps) {
  if (itemCount === 0) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
      <div className="mx-auto max-w-lg space-y-2.5 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Receipt className="size-4" strokeWidth={1.5} />
            <span>
              Tạm tính · <span className="font-medium text-foreground tabular-nums">{itemCount}</span> món
            </span>
          </div>
          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalAmount)}</span>
        </div>
        {orderingPaused ? (
          <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-center text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {waitingForService
              ? 'Quán đã nhận đủ tiền. Bạn có thể theo dõi các món đang chờ giao.'
              : 'Quán đang kiểm tra giao dịch. Vui lòng không chuyển thêm tiền.'}
          </p>
        ) : (
          <Button asChild size="lg" className="h-11 w-full justify-between rounded-xl text-sm font-semibold">
            <Link href="/guest/menu">
              Thêm món
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}
