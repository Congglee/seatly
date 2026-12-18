import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/lib/utils/currency'
import { Banknote, QrCode, Receipt } from 'lucide-react'

interface OrdersSummaryFooterProps {
  unpaidTotal: number
  unpaidCount: number
  paidTotal: number
  paidCount: number
  onOpenPayment?: () => void
  isPaymentDisabled?: boolean
}

export default function OrdersSummaryFooter({
  unpaidTotal,
  unpaidCount,
  paidTotal,
  paidCount,
  onOpenPayment,
  isPaymentDisabled,
}: OrdersSummaryFooterProps) {
  const hasAnyOrders = unpaidCount > 0 || paidCount > 0
  if (!hasAnyOrders) return null

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-lg space-y-2.5 px-4 py-3">
        {unpaidCount > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Receipt className="size-4" strokeWidth={1.5} />
                <span>
                  <span className="font-semibold text-foreground tabular-nums">{unpaidCount}</span> món chưa thanh toán
                </span>
              </div>
              <span className="font-semibold text-foreground tabular-nums">{formatCurrency(unpaidTotal)}</span>
            </div>
            <Button
              type="button"
              onClick={onOpenPayment}
              disabled={isPaymentDisabled || !onOpenPayment}
              className="h-10 w-full gap-2 rounded-xl transition-transform duration-100 active:scale-[0.99]"
            >
              <QrCode className="size-4" strokeWidth={1.75} />
              Thanh toán QR
            </Button>
          </div>
        )}
        {unpaidCount > 0 && paidCount > 0 && <Separator className="bg-border/60" />}
        {paidCount > 0 && (
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Banknote className="size-4" strokeWidth={1.5} />
              <span>
                <span className="font-medium text-muted-foreground tabular-nums">{paidCount}</span> món đã thanh toán
              </span>
            </div>
            <span className="font-medium text-muted-foreground tabular-nums">{formatCurrency(paidTotal)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
