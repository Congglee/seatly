import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { GuestCartLine } from '@/app/guest/menu/hooks/use-guest-cart'
import { formatCurrency } from '@/lib/utils/currency'
import { Loader2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'

interface GuestCartSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  lines: GuestCartLine[]
  totalItems: number
  totalPrice: number
  isSubmitting: boolean
  onUpdateQuantity: (key: string, quantity: number) => void
  onRemove: (key: string) => void
  onSubmit: () => void
}

export default function GuestCartSheet({
  open,
  onOpenChange,
  lines,
  totalItems,
  totalPrice,
  isSubmitting,
  onUpdateQuantity,
  onRemove,
  onSubmit,
}: GuestCartSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto flex max-h-[88dvh] w-full max-w-lg flex-col gap-0 overflow-hidden rounded-t-2xl p-0"
      >
        <SheetHeader className="border-b border-border/60 px-5 pt-5 pb-4 text-left">
          <div className="flex items-center gap-2">
            <ShoppingBag className="size-4 text-primary" strokeWidth={1.75} />
            <SheetTitle className="text-base">Món đã chọn</SheetTitle>
          </div>
          <SheetDescription className="text-xs leading-relaxed">
            Kiểm tra lại món, tuỳ chọn và ghi chú trước khi gửi tới bếp. Mỗi lần gửi là một đợt món mới.
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">Giỏ món đang trống.</div>
        ) : (
          <ScrollArea className="min-h-0 flex-1">
            <div className="divide-y divide-border/50 px-5">
              {lines.map((line) => (
                <div key={line.key} className="space-y-2.5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold leading-snug text-foreground">{line.name}</p>
                      {line.options.length > 0 ? (
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {line.options.map((option) => option.name).join(' · ')}
                        </p>
                      ) : null}
                      {line.note ? (
                        <p className="rounded-md bg-amber-500/10 px-2 py-1 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
                          Ghi chú: {line.note}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold text-foreground tabular-nums">
                        {formatCurrency(line.priceVnd * line.quantity)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onRemove(line.key)}
                        disabled={isSubmitting}
                        aria-label={`Xoá ${line.name}`}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatCurrency(line.priceVnd)} / món
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        onClick={() => onUpdateQuantity(line.key, line.quantity - 1)}
                        disabled={isSubmitting}
                        aria-label={`Giảm ${line.name}`}
                      >
                        <Minus className="size-3.5" />
                      </Button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        onClick={() => onUpdateQuantity(line.key, line.quantity + 1)}
                        disabled={isSubmitting || line.quantity >= 99}
                        aria-label={`Tăng ${line.name}`}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}

        <div className="border-t border-border/60 bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="mb-3 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Tổng cộng · <span className="font-medium text-foreground tabular-nums">{totalItems}</span> món
            </span>
            <span className="font-semibold text-foreground tabular-nums">{formatCurrency(totalPrice)}</span>
          </div>
          <Button
            type="button"
            size="lg"
            disabled={lines.length === 0 || isSubmitting}
            onClick={onSubmit}
            className="h-12 w-full rounded-xl text-sm font-semibold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang gửi tới bếp...
              </>
            ) : (
              'Gửi món'
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
