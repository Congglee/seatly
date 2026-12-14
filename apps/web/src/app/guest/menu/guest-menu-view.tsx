'use client'

import MenuDishCard from '@/app/guest/menu/_components/menu-dish-card'
import MenuEmptyState from '@/app/guest/menu/_components/menu-empty-state'
import MenuOrderSummary from '@/app/guest/menu/_components/menu-order-summary'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { MockDishStatus } from '@/constants/type'
import { mockDishes } from '@/constants/mock-data'
import { cn } from '@/lib/utils'
import { ClipboardList, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

export default function GuestMenuView() {
  const [searchQuery, setSearchQuery] = useState('')
  const [orders, setOrders] = useState<{ dishId: string; quantity: number }[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  const quantityByDishId = useMemo(() => {
    return orders.reduce<Record<string, number>>((result, order) => {
      result[order.dishId] = order.quantity
      return result
    }, {})
  }, [orders])

  const visibleDishes = useMemo(() => {
    return mockDishes.filter((dish) => {
      if (dish.status === MockDishStatus.Hidden) return false

      if (!searchQuery.trim()) return true

      const query = searchQuery.toLowerCase().trim()
      return dish.name.toLowerCase().includes(query) || dish.description.toLowerCase().includes(query)
    })
  }, [searchQuery])

  const sortedDishes = useMemo(() => {
    return [...visibleDishes].sort((a, b) => {
      if (a.status === MockDishStatus.Available && b.status === MockDishStatus.Unavailable) return -1
      if (a.status === MockDishStatus.Unavailable && b.status === MockDishStatus.Available) return 1
      return 0
    })
  }, [visibleDishes])

  const availableDishCount = useMemo(
    () => sortedDishes.filter((dish) => dish.status === MockDishStatus.Available).length,
    [sortedDishes],
  )

  const handleQuantityChange = (dishId: string, quantity: number) => {
    setOrders((prevOrders) => {
      if (quantity <= 0) return prevOrders.filter((order) => order.dishId !== dishId)

      const currentOrderIndex = prevOrders.findIndex((order) => order.dishId === dishId)
      if (currentOrderIndex === -1) return [...prevOrders, { dishId, quantity }]

      const nextOrders = [...prevOrders]
      nextOrders[currentOrderIndex] = { ...nextOrders[currentOrderIndex], quantity }
      return nextOrders
    })
  }

  const totalItems = useMemo(() => orders.reduce((result, order) => result + order.quantity, 0), [orders])

  const totalPrice = useMemo(() => {
    return orders.reduce((result, order) => {
      const dish = mockDishes.find((item) => item.id === order.dishId)
      return result + (dish ? dish.price * order.quantity : 0)
    }, 0)
  }, [orders])

  const createGuestOrders = () => {
    if (orders.length === 0 || isSubmitting) return

    setIsSubmitting(true)
    window.setTimeout(() => {
      toast.success('Đã gửi đơn (UI demo)')
      router.push('/guest/orders')
    }, 450)
  }

  return (
    <>
      <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Thực đơn</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">Xem món ăn và thêm vào đơn của bạn.</p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 shrink-0 rounded-lg border-border/60 px-2.5 text-xs font-medium transition-transform duration-100 active:scale-[0.98]"
          >
            <Link href="/guest/orders">
              <ClipboardList className="size-3.5" strokeWidth={2} />
              Đơn của bạn
            </Link>
          </Button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-lg space-y-3.5 px-4 pb-2">
        <div className="relative">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/60"
            strokeWidth={1.5}
          />
          <Input
            type="text"
            placeholder="Tìm món ăn..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="h-10 rounded-xl border-border/60 bg-muted/40 pr-4 pl-9 text-sm transition-colors duration-200 placeholder:text-muted-foreground/50 focus-visible:border-primary/50 focus-visible:ring-primary/30"
          />
        </div>
        <Separator className="bg-border/40" />
        {sortedDishes.length > 0 && (
          <p className="text-xs leading-snug text-muted-foreground tabular-nums">
            {availableDishCount} món còn phục vụ
            {sortedDishes.length > availableDishCount && (
              <span className="text-muted-foreground/60">
                {' '}
                · {sortedDishes.length - availableDishCount} món tạm hết
              </span>
            )}
          </p>
        )}
      </div>
      <div className={cn('mx-auto w-full max-w-lg flex-1 px-4 py-3', totalItems > 0 ? 'pb-40' : 'pb-8')}>
        {sortedDishes.length === 0 ? (
          <MenuEmptyState />
        ) : (
          <div className="space-y-3">
            {sortedDishes.map((dish) => (
              <MenuDishCard
                key={dish.id}
                dish={dish}
                quantity={quantityByDishId[dish.id] ?? 0}
                onIncrement={(dishId) => handleQuantityChange(dishId, (quantityByDishId[dishId] ?? 0) + 1)}
                onDecrement={(dishId) => handleQuantityChange(dishId, Math.max(0, (quantityByDishId[dishId] ?? 0) - 1))}
              />
            ))}
          </div>
        )}
      </div>
      <MenuOrderSummary
        totalItems={totalItems}
        totalPrice={totalPrice}
        isSubmitting={isSubmitting}
        onSubmit={createGuestOrders}
      />
    </>
  )
}
