import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { GuestMenuItemType } from '@seatly/shared'
import { Check, Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'

interface DishOrderSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dish: GuestMenuItemType | null
  onAdd: (input: { dish: GuestMenuItemType; optionIds: string[]; note: string; quantity: number }) => void
}

export default function DishOrderSheet({ open, onOpenChange, dish, onAdd }: DishOrderSheetProps) {
  const [quantity, setQuantity] = useState(1)
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([])
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!open || !dish) return

    setQuantity(1)
    setSelectedOptionIds([])
    setNote('')
  }, [dish, open])

  if (!dish) return null

  const handleSubmit = () => {
    onAdd({
      dish,
      optionIds: selectedOptionIds,
      note,
      quantity,
    })
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[88dvh] w-full max-w-lg gap-0 overflow-y-auto rounded-t-2xl p-0"
      >
        <SheetHeader className="border-b border-border/60 px-5 pt-5 pb-4 text-left">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <SheetTitle className="text-base leading-snug">{dish.name}</SheetTitle>
              <SheetDescription className="text-xs leading-relaxed">
                {dish.description || `Chuẩn bị khoảng ${dish.prepMinutes} phút`}
              </SheetDescription>
            </div>
            <span className="shrink-0 text-sm font-semibold text-primary tabular-nums">
              {formatCurrency(dish.priceVnd)}
            </span>
          </div>
        </SheetHeader>

        <div className="space-y-5 px-5 py-4">
          {dish.options.length > 0 ? (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">Tuỳ chọn</h3>
                <Badge variant="outline" className="text-[10px] font-medium text-muted-foreground">
                  Không đổi giá
                </Badge>
              </div>
              <ToggleGroup
                type="multiple"
                variant="outline"
                size="sm"
                value={selectedOptionIds}
                onValueChange={setSelectedOptionIds}
                className="flex flex-wrap"
              >
                {dish.options.map((option) => {
                  const isSelected = selectedOptionIds.includes(option.id)

                  return (
                    <ToggleGroupItem
                      key={option.id}
                      value={option.id}
                      className={cn(
                        'gap-1.5 px-3 data-[state=on]:border-primary/40 data-[state=on]:bg-primary/10 data-[state=on]:text-primary',
                      )}
                    >
                      {isSelected ? <Check /> : null}
                      {option.name}
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            </section>
          ) : null}

          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-foreground">Ghi chú cho bếp</h3>
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ví dụ: không hành, ít đá..."
              maxLength={200}
              rows={2}
              className="min-h-16 resize-none rounded-xl border-border/60 bg-muted/30 text-sm"
            />
            <p className="text-[11px] text-muted-foreground">{note.length}/200 ký tự</p>
          </section>

          <section className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5">
            <span className="text-sm font-medium text-foreground">Số lượng</span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                disabled={quantity <= 1}
                aria-label="Giảm số lượng"
              >
                <Minus className="size-3.5" />
              </Button>
              <span className="w-8 text-center text-sm font-semibold tabular-nums">{quantity}</span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setQuantity((current) => Math.min(99, current + 1))}
                aria-label="Tăng số lượng"
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </section>
        </div>

        <div className="border-t border-border/60 bg-card px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Separator className="mb-3 bg-border/50" />
          <Button
            type="button"
            size="lg"
            onClick={handleSubmit}
            className="h-12 w-full justify-between rounded-xl text-sm font-semibold"
          >
            <span>Thêm vào giỏ</span>
            <span className="tabular-nums">{formatCurrency(dish.priceVnd * quantity)}</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
