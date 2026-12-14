import Image from 'next/image'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { MockDishStatus } from '@/constants/type'
import type { MockDishType } from '@/schemas/dish.schema'
import { Minus, Plus } from 'lucide-react'

interface MenuDishCardProps {
  dish: MockDishType
  quantity: number
  onIncrement: (dishId: string) => void
  onDecrement: (dishId: string) => void
}

export default function MenuDishCard({ dish, quantity, onIncrement, onDecrement }: MenuDishCardProps) {
  const isUnavailable = dish.status === MockDishStatus.Unavailable

  return (
    <div
      className={cn(
        'flex gap-3 rounded-xl border border-border bg-card p-3 transition-colors duration-150',
        isUnavailable && 'opacity-60',
      )}
    >
      <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-28">
        <Image
          src={dish.image}
          alt={dish.name}
          fill
          sizes="(max-width: 640px) 96px, 112px"
          className={cn('object-cover', isUnavailable && 'grayscale')}
        />
        {isUnavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Badge variant="secondary" className="px-1.5 py-0.5 text-[10px] font-semibold">
              Tạm hết
            </Badge>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="space-y-0.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-sm leading-snug font-semibold text-foreground">{dish.name}</h3>
            <span className="shrink-0 text-sm font-semibold text-primary tabular-nums">
              {formatCurrency(dish.price)}
            </span>
          </div>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{dish.description}</p>
        </div>
        <div className="flex items-center justify-end gap-1 pt-0.5">
          {!isUnavailable && (
            <>
              <Button
                variant="outline"
                size="icon"
                className={cn(
                  'size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95',
                  quantity === 0 && 'invisible',
                )}
                onClick={() => onDecrement(dish.id)}
                aria-label={`Giảm số lượng ${dish.name}`}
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
                variant="outline"
                size="icon"
                className="size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95"
                onClick={() => onIncrement(dish.id)}
                aria-label={`Tăng số lượng ${dish.name}`}
              >
                <Plus className="size-3.5" strokeWidth={2} />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
