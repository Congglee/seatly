import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { GuestCartLine } from '@/app/guest/menu/hooks/use-guest-cart'
import { formatCurrency } from '@/lib/utils/currency'
import { ChatCenteredTextIcon } from '@phosphor-icons/react/dist/csr/ChatCenteredText'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { ShoppingBagIcon } from '@phosphor-icons/react/dist/csr/ShoppingBag'
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'

interface GuestCartSheetProps {
  contextLabel: string
  open: boolean
  onOpenChange: (open: boolean) => void
  lines: GuestCartLine[]
  totalItems: number
  totalPrice: number
  isSubmitting: boolean
  orderingPaused?: boolean
  onUpdateQuantity: (key: string, quantity: number) => void
  onNoteChange: (key: string, note: string) => void
  onRemove: (key: string) => void
  onSubmit: () => void
}

export default function GuestCartSheet({
  contextLabel,
  open,
  onOpenChange,
  lines,
  totalItems,
  totalPrice,
  isSubmitting,
  orderingPaused = false,
  onUpdateQuantity,
  onNoteChange,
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
            <ShoppingBagIcon className="size-4 text-primary-ink" weight="regular" />
            <SheetTitle className="text-base wrap-anywhere">{contextLabel} · Món đã chọn</SheetTitle>
            <SheetClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="-my-2 -mr-2 ml-auto"
                aria-label="Đóng giỏ món"
              >
                <XIcon />
              </Button>
            </SheetClose>
          </div>
          <SheetDescription className="text-xs leading-relaxed">
            Thêm ghi chú cho từng món nếu cần, kiểm tra lại rồi gửi tới bếp. Mỗi lần gửi là một đợt món mới.
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">Giỏ món đang trống.</div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border">
            <div className="divide-y divide-border/50 px-5">
              {lines.map((line) => (
                <div key={line.key} className="space-y-2.5 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 text-sm leading-snug font-semibold text-foreground">{line.name}</p>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-semibold text-foreground tabular-nums">
                          {formatCurrency(line.priceVnd * line.quantity)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-lg"
                          onClick={() => onRemove(line.key)}
                          disabled={isSubmitting}
                          aria-label={`Xoá ${line.name}`}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <TrashIcon className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    {line.options.length > 0 ? (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {line.options.map((option) => option.name).join(' · ')}
                      </p>
                    ) : null}
                  </div>

                  <div className="relative">
                    <ChatCenteredTextIcon
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground/70"
                      weight="regular"
                    />
                    <Input
                      type="text"
                      value={line.note}
                      onChange={(event) => onNoteChange(line.key, event.target.value)}
                      placeholder="Ghi chú cho bếp (không hành, ít đá...)"
                      maxLength={200}
                      disabled={isSubmitting}
                      aria-label={`Ghi chú cho ${line.name}`}
                      className="h-11 rounded-lg border-border/50 bg-muted/30 py-1 pr-2.5 pl-8 disabled:opacity-60"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatCurrency(line.priceVnd)} / món
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-lg"
                        onClick={() => onUpdateQuantity(line.key, line.quantity - 1)}
                        disabled={isSubmitting}
                        aria-label={`Giảm ${line.name}`}
                      >
                        <MinusIcon className="size-3.5" />
                      </Button>
                      <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-lg"
                        onClick={() => onUpdateQuantity(line.key, line.quantity + 1)}
                        disabled={isSubmitting || line.quantity >= 99}
                        aria-label={`Tăng ${line.name}`}
                      >
                        <PlusIcon className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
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
            disabled={lines.length === 0 || isSubmitting || orderingPaused}
            onClick={onSubmit}
            className="h-12 w-full rounded-xl text-sm font-semibold"
          >
            {isSubmitting ? (
              <>
                <CircleNotchIcon className="size-4 animate-spin" />
                Đang gửi tới bếp...
              </>
            ) : orderingPaused ? (
              'Tạm khóa gọi thêm món'
            ) : (
              'Gửi món'
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
