import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ShoppingBagIcon } from '@phosphor-icons/react/dist/csr/ShoppingBag'

interface MenuOrderSummaryProps {
  totalItems: number
  totalPrice: number
  orderingPaused?: boolean
  onOpenCart: () => void
  onReset: () => void
}

export default function MenuOrderSummary({
  totalItems,
  totalPrice,
  orderingPaused = false,
  onOpenCart,
  onReset,
}: MenuOrderSummaryProps) {
  if (totalItems === 0) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.06)]">
      <div className="mx-auto max-w-lg space-y-2.5 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ShoppingBagIcon className="size-4" weight="light" />
            <span>
              <span className="font-semibold text-foreground tabular-nums">{totalItems}</span> món đã chọn
            </span>
          </div>
          <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalPrice)}</span>
        </div>
        <Separator className="bg-border/60" />
        <div className="flex h-12 items-stretch gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onReset}
            aria-label="Đặt lại lựa chọn món"
            className="h-full min-h-0 shrink-0 rounded-xl border-border/70 bg-muted/30 px-3 py-0 text-sm font-medium text-muted-foreground shadow-sm hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
          >
            <ArrowCounterClockwiseIcon className="size-4" />
            Đặt lại
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={onOpenCart}
            disabled={orderingPaused}
            className="h-full min-h-0 flex-1 justify-between rounded-xl bg-primary px-4 py-0 text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md active:translate-y-[1px] active:scale-[0.98]"
          >
            <span>{orderingPaused ? 'Tạm khóa gọi thêm món' : 'Xem giỏ & gửi món'}</span>
            <ArrowRightIcon className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
