import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import { ArrowRight, ShoppingBag } from 'lucide-react'

interface MenuOrderSummaryProps {
  totalItems: number
  totalPrice: number
  onOpenCart: () => void
}

export default function MenuOrderSummary({ totalItems, totalPrice, onOpenCart }: MenuOrderSummaryProps) {
  if (totalItems === 0) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
      <div className="mx-auto max-w-lg space-y-2.5 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShoppingBag className="size-4" strokeWidth={1.5} />
            <span>
              <span className="font-semibold text-foreground tabular-nums">{totalItems}</span> món đã chọn
            </span>
          </div>
          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalPrice)}</span>
        </div>
        <Separator className="bg-border/60" />
        <Button
          type="button"
          size="lg"
          onClick={onOpenCart}
          className="h-12 w-full justify-between rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md active:translate-y-[1px] active:scale-[0.98]"
        >
          <span>Xem giỏ & gửi món</span>
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}
