import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { GuestMenuItemType } from '@seatly/shared'
import { Check, ImageOff, Minus, Plus } from 'lucide-react'

interface MenuDishCardProps {
  dish: GuestMenuItemType
  quantity: number
  selectedOptionIds: string[]
  onIncrement: (dish: GuestMenuItemType) => void
  onDecrement: (dish: GuestMenuItemType) => void
  onOptionIdsChange: (dish: GuestMenuItemType, optionIds: string[]) => void
  disabled?: boolean
}

export default function MenuDishCard({
  dish,
  quantity,
  selectedOptionIds,
  onIncrement,
  onDecrement,
  onOptionIdsChange,
  disabled = false,
}: MenuDishCardProps) {
  const isSoldOut = dish.status === 'SOLD_OUT' || !dish.isOrderable
  const isUnavailable = isSoldOut || disabled

  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border border-border bg-card p-3 transition-colors duration-150',
        isUnavailable && 'opacity-70',
      )}
    >
      <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted sm:size-28">
        {dish.imageUrl ? (
          <div
            role="img"
            aria-label={dish.name}
            className={cn('h-full w-full bg-cover bg-center', isUnavailable && 'grayscale')}
            style={{ backgroundImage: `url(${dish.imageUrl})` }}
          />
        ) : (
          <ImageOff className="size-5 text-muted-foreground" />
        )}
        {isUnavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Badge variant="secondary" className="px-1.5 py-0.5 text-[10px] font-semibold">
              {isSoldOut ? 'Tạm hết' : 'Tạm khóa'}
            </Badge>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-sm leading-snug font-semibold text-foreground">{dish.name}</h3>
            <span className="shrink-0 text-sm font-semibold text-primary tabular-nums">
              {formatCurrency(dish.priceVnd)}
            </span>
          </div>
          {dish.description ? (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{dish.description}</p>
          ) : null}
          {dish.options.length > 0 ? (
            isUnavailable ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {dish.options.map((option) => (
                  <Badge
                    key={option.id}
                    variant="outline"
                    className="border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                  >
                    {option.name}
                  </Badge>
                ))}
              </div>
            ) : (
              <ToggleGroup
                type="multiple"
                variant="outline"
                size="sm"
                value={selectedOptionIds}
                onValueChange={(value) => onOptionIdsChange(dish, value)}
                disabled={disabled}
                aria-label={`Tuỳ chọn cho ${dish.name}`}
                className="flex w-full flex-wrap gap-1.5 pt-0.5"
              >
                {dish.options.map((option) => {
                  const isSelected = selectedOptionIds.includes(option.id)

                  return (
                    <ToggleGroupItem
                      key={option.id}
                      value={option.id}
                      className="h-7 gap-1 rounded-full border-border/60 bg-muted/30 px-2.5 text-[11px] font-medium text-muted-foreground data-[state=on]:border-primary/40 data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
                    >
                      {isSelected ? <Check className="size-3" strokeWidth={2.5} /> : null}
                      {option.name}
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            )
          ) : null}
          <p className="pt-0.5 text-[10px] text-muted-foreground/70">Chuẩn bị ~{dish.prepMinutes} phút</p>
        </div>
        {!isSoldOut ? (
          <div className="flex items-center justify-end gap-1 pt-0.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={disabled}
              onClick={() => onDecrement(dish)}
              aria-label={`Giảm số lượng ${dish.name}`}
              className={cn(
                'size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95',
                quantity === 0 && 'invisible',
              )}
            >
              <Minus className="size-3.5" strokeWidth={2} />
            </Button>
            <span
              className={cn(
                'w-7 text-center text-sm font-semibold text-foreground tabular-nums transition-opacity duration-100',
                quantity === 0 && 'invisible',
              )}
            >
              {quantity}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onClick={() => onIncrement(dish)}
              disabled={disabled || quantity >= 99}
              aria-label={`Tăng số lượng ${dish.name}`}
              className="size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95"
            >
              <Plus className="size-3.5" strokeWidth={2} />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
