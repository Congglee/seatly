import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils/currency'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import Link from 'next/link'

interface OrdersSummaryFooterProps {
  totalAmount: number
  itemCount: number
  canAddMore: boolean
}

export default function OrdersSummaryFooter({ totalAmount, itemCount, canAddMore }: OrdersSummaryFooterProps) {
  if (itemCount === 0) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
      <div className="mx-auto max-w-lg space-y-2.5 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ReceiptIcon className="size-4" weight="light" />
            <span>
              Tạm tính · <span className="font-medium text-foreground tabular-nums">{itemCount}</span> món
            </span>
          </div>
          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalAmount)}</span>
        </div>
        {canAddMore ? (
          <Button asChild size="lg" className="h-11 w-full justify-between rounded-xl text-sm font-semibold">
            <Link href="/guest/menu">
              Thêm món
              <ArrowRightIcon className="size-4" />
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
