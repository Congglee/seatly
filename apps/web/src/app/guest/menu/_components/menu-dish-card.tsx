import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { GuestMenuItemType } from '@seatly/shared'
import { ImageOff, Plus } from 'lucide-react'

interface MenuDishCardProps {
  dish: GuestMenuItemType
  onSelect: (dish: GuestMenuItemType) => void
}

export default function MenuDishCard({ dish, onSelect }: MenuDishCardProps) {
  const isUnavailable = dish.status === 'SOLD_OUT' || !dish.isOrderable

  return (
    <button
      type="button"
      disabled={isUnavailable}
      onClick={() => onSelect(dish)}
      aria-label={isUnavailable ? `${dish.name} tạm hết` : `Chọn ${dish.name}`}
      className={cn(
        'flex w-full gap-3 rounded-xl border border-border bg-card p-3 text-left transition-all duration-150',
        isUnavailable
          ? 'cursor-not-allowed opacity-70'
          : 'hover:border-primary/35 hover:bg-card/80 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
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
              Tạm hết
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
            <span className="text-[10px] text-muted-foreground/70">Chuẩn bị ~{dish.prepMinutes} phút</span>
          </div>
        </div>
        {!isUnavailable ? (
          <div className="flex items-center justify-end">
            <span className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">
              <Plus className="size-3.5" strokeWidth={2.25} />
              Thêm món
            </span>
          </div>
        ) : null}
      </div>
    </button>
  )
}
