import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { GuestMenuItemType } from '@seatly/shared'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { ImageBrokenIcon } from '@phosphor-icons/react/dist/csr/ImageBroken'
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import Image from 'next/image'
import { useState } from 'react'

interface MenuDishCardProps {
  dish: GuestMenuItemType
  quantity: number
  selectedOptionIds: string[]
  onIncrement: (dish: GuestMenuItemType) => void
  onDecrement: (dish: GuestMenuItemType) => void
  onOptionIdsChange: (dish: GuestMenuItemType, optionIds: string[]) => void
  disabled?: boolean
  priority?: boolean
}

const canOptimizeImage = (url: string) => {
  if (url.startsWith('/')) return true

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false

    return (
      ['images.unsplash.com', 'images.pexels.com', 'api.qrserver.com'].includes(parsed.hostname) ||
      parsed.hostname.endsWith('.ufs.sh') ||
      parsed.hostname.endsWith('.ufs.io')
    )
  } catch {
    return false
  }
}

export default function MenuDishCard({
  dish,
  quantity,
  selectedOptionIds,
  onIncrement,
  onDecrement,
  onOptionIdsChange,
  disabled = false,
  priority = false,
}: MenuDishCardProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const isSoldOut = dish.status === 'SOLD_OUT' || !dish.isOrderable
  const isUnavailable = isSoldOut || disabled
  const showImage = Boolean(dish.imageUrl) && failedUrl !== dish.imageUrl
  const imageLoading = priority ? 'eager' : 'lazy'

  return (
    <div className="flex gap-3 rounded-xl border border-border bg-card p-3 transition-colors duration-150">
      <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted sm:size-28">
        {showImage && dish.imageUrl ? (
          canOptimizeImage(dish.imageUrl) ? (
            <Image
              src={dish.imageUrl}
              alt={dish.name}
              fill
              sizes="(min-width: 640px) 112px, 96px"
              quality={70}
              loading={imageLoading}
              fetchPriority={priority ? 'high' : 'auto'}
              className={cn('object-cover', isUnavailable && 'grayscale')}
              onError={() => setFailedUrl(dish.imageUrl)}
            />
          ) : (
            <img
              src={dish.imageUrl}
              alt={dish.name}
              loading={imageLoading}
              decoding="async"
              className={cn('absolute inset-0 h-full w-full object-cover', isUnavailable && 'grayscale')}
              onError={() => setFailedUrl(dish.imageUrl)}
            />
          )
        ) : (
          <ImageBrokenIcon className="size-5 text-muted-foreground" aria-hidden="true" />
        )}
        {isUnavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <Badge variant="secondary" className="px-1.5 py-0.5 text-xs font-semibold">
              {isSoldOut ? 'Tạm hết' : 'Tạm khóa'}
            </Badge>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
            <h3 className="text-sm leading-snug font-semibold wrap-anywhere text-foreground">{dish.name}</h3>
            <span className="shrink-0 text-sm font-semibold text-primary-ink tabular-nums">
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
                    className="border-border/60 bg-muted/40 px-2 py-0.5 text-xs font-medium text-muted-foreground"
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
                      className="h-auto min-h-11 min-w-11 gap-1 rounded-full border-border/60 bg-muted/30 px-2.5 text-xs font-medium wrap-anywhere whitespace-normal text-muted-foreground data-[state=on]:border-primary/40 data-[state=on]:bg-primary/10 data-[state=on]:text-primary-ink"
                    >
                      {isSelected ? <CheckIcon className="size-3" weight="bold" /> : null}
                      {option.name}
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            )
          ) : null}
          <p className="pt-0.5 text-xs text-muted-foreground">Chuẩn bị ~{dish.prepMinutes} phút</p>
        </div>
        {!isSoldOut ? (
          <div className="flex items-center justify-end gap-1 pt-0.5">
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              disabled={disabled}
              onClick={() => onDecrement(dish)}
              aria-label={`Giảm số lượng ${dish.name}`}
              className={cn(
                'rounded-lg border-border/60 transition-transform duration-100 active:scale-95',
                quantity === 0 && 'invisible',
              )}
            >
              <MinusIcon className="size-3.5" weight="regular" />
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
              size="icon-lg"
              onClick={() => onIncrement(dish)}
              disabled={disabled || quantity >= 99}
              aria-label={`Tăng số lượng ${dish.name}`}
              className="rounded-lg border-border/60 transition-transform duration-100 active:scale-95"
            >
              <PlusIcon className="size-3.5" weight="regular" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
