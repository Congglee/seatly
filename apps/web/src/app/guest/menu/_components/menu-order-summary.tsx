import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import { ArrowRight, Loader2, ShoppingBag } from 'lucide-react'

interface MenuOrderSummaryProps {
  totalItems: number
  totalPrice: number
  isSubmitting: boolean
  onSubmit: () => void
}

export default function MenuOrderSummary({ totalItems, totalPrice, isSubmitting, onSubmit }: MenuOrderSummaryProps) {
  if (totalItems === 0) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-lg space-y-3 px-4 py-3">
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
          size="lg"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md active:translate-y-[1px] active:scale-[0.98]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Đang đặt món...
            </>
          ) : (
            <>
              Đặt món
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
