import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { GuestMenuItemType } from '@seatly/shared'
import { ImageOff } from 'lucide-react'

interface MenuDishCardProps {
  dish: GuestMenuItemType
}

const MenuDishCard = ({ dish }: MenuDishCardProps) => {
  const isUnavailable = dish.status === 'SOLD_OUT' || !dish.isOrderable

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
              Tạm hết
            </Badge>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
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
      </div>
    </div>
  )
}

export default MenuDishCard
