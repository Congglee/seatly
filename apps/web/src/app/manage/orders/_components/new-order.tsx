import GuestsDialog from '@/app/manage/orders/_components/guests-dialog'
import TablesDialog from '@/app/manage/orders/_components/tables-dialog'
import SubmitButton from '@/components/submit-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { mockCurrentAccount, mockDishes } from '@/constants/mock-data'
import { MockDishStatus, MockOrderStatus } from '@/constants/type'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { getTableStatus } from '@/lib/utils/restaurant-status'
import type { MockGuestType } from '@/schemas/account.schema'
import type { MockDishType } from '@/schemas/dish.schema'
import type { MockOrderType } from '@/schemas/order.schema'
import type { MockTableType } from '@/schemas/table.schema'
import { Minus, Plus, UserRound } from 'lucide-react'
import Image from 'next/image'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

interface OrderDraftItem {
  dishId: string
  quantity: number
}

interface NewOrderProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (orders: MockOrderType[]) => void
}

export default function NewOrder({ open, onOpenChange, onCreated }: NewOrderProps) {
  const [isNewGuest, setIsNewGuest] = useState(true)
  const [guestName, setGuestName] = useState('')
  const [selectedGuest, setSelectedGuest] = useState<MockGuestType | null>(null)
  const [selectedTable, setSelectedTable] = useState<MockTableType | null>(null)
  const [orders, setOrders] = useState<OrderDraftItem[]>([])

  const dishes = useMemo(() => {
    return [...mockDishes]
      .filter((dish) => dish.status !== MockDishStatus.Hidden)
      .sort((a, b) => {
        if (a.status === MockDishStatus.Available && b.status === MockDishStatus.Unavailable) {
          return -1
        }

        if (a.status === MockDishStatus.Unavailable && b.status === MockDishStatus.Available) {
          return 1
        }

        return 0
      })
  }, [])

  const quantityByDishId = useMemo(() => {
    return orders.reduce<Record<string, number>>((result, order) => {
      result[order.dishId] = order.quantity
      return result
    }, {})
  }, [orders])

  const totalItems = useMemo(() => orders.reduce((result, order) => result + order.quantity, 0), [orders])

  const totalPrice = useMemo(() => {
    return dishes.reduce((result, dish) => {
      const quantity = quantityByDishId[dish.id] ?? 0

      if (quantity === 0) {
        return result
      }

      return result + quantity * dish.price
    }, 0)
  }, [dishes, quantityByDishId])

  const handleResetAddOrderForm = () => {
    setIsNewGuest(true)
    setGuestName('')
    setSelectedGuest(null)
    setSelectedTable(null)
    setOrders([])
  }

  const handleNewOrderSheetOpenChange = (value: boolean) => {
    if (!value) {
      handleResetAddOrderForm()
    }

    onOpenChange(value)
  }

  const handleQuantityChange = (dishId: string, quantity: number) => {
    setOrders((prevOrders) => {
      if (quantity <= 0) {
        return prevOrders.filter((order) => order.dishId !== dishId)
      }

      const orderIndex = prevOrders.findIndex((order) => order.dishId === dishId)

      if (orderIndex === -1) {
        return [...prevOrders, { dishId, quantity }]
      }

      const nextOrders = [...prevOrders]
      nextOrders[orderIndex] = {
        ...nextOrders[orderIndex],
        quantity,
      }

      return nextOrders
    })
  }

  const handleIncrement = (dishId: string) => {
    const currentQuantity = quantityByDishId[dishId] ?? 0
    handleQuantityChange(dishId, currentQuantity + 1)
  }

  const handleDecrement = (dishId: string) => {
    const currentQuantity = quantityByDishId[dishId] ?? 0
    handleQuantityChange(dishId, Math.max(0, currentQuantity - 1))
  }

  const canSubmitNewGuest = Boolean(selectedTable) && guestName.trim().length > 0 && orders.length > 0
  const canSubmitExistingGuest = Boolean(selectedGuest?.id) && selectedGuest?.tableNumber !== null && orders.length > 0

  const handleSubmit = () => {
    if (orders.length === 0) return

    const now = new Date().toISOString()
    let guest: MockGuestType | null = selectedGuest

    if (isNewGuest) {
      if (!selectedTable || !guestName.trim()) {
        toast.error('Vui lòng nhập tên khách và chọn bàn.')
        return
      }

      guest = {
        id: `guest-local-${Date.now()}`,
        name: guestName.trim(),
        tableNumber: selectedTable.number,
        createdAt: now,
        updatedAt: now,
      }
    }

    if (!guest) {
      toast.error('Vui lòng chọn khách hiện có.')
      return
    }

    if (guest.tableNumber === null) {
      toast.error('Khách này không còn được gán với bàn nào.')
      return
    }

    const resolvedGuest = guest
    const tableNumber = resolvedGuest.tableNumber
    const createdOrders = orders.reduce<MockOrderType[]>((result, order, index) => {
      const dish = mockDishes.find((item) => item.id === order.dishId)

      if (!dish) {
        return result
      }

      result.push({
        id: `order-local-${Date.now()}-${index}`,
        guestId: resolvedGuest.id,
        guest: resolvedGuest,
        tableNumber,
        dishSnapshotId: `snapshot-${dish.id}`,
        dishSnapshot: {
          id: `snapshot-${dish.id}`,
          name: dish.name,
          price: dish.price,
          image: dish.image,
          description: dish.description,
          status: dish.status,
          dishId: dish.id,
          createdAt: dish.createdAt,
          updatedAt: dish.updatedAt,
        },
        quantity: order.quantity,
        orderHandlerId: mockCurrentAccount.id,
        paymentId: null,
        orderHandler: mockCurrentAccount,
        status: MockOrderStatus.Pending,
        createdAt: now,
        updatedAt: now,
      })

      return result
    }, [])

    onCreated?.(createdOrders)
    toast.success('Tạo đơn hàng thành công')
    handleNewOrderSheetOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={handleNewOrderSheetOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>Thêm đơn hàng</SheetTitle>
          <SheetDescription>Tạo đơn cho khách mới hoặc thêm món cho khách hiện có.</SheetDescription>
        </SheetHeader>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            handleSubmit()
          }}
          className="space-y-6 pt-4"
          noValidate
        >
          <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">Khách mới</p>
              <p className="text-xs text-muted-foreground">
                Tắt tùy chọn này để chọn khách hiện có từ danh sách gần đây.
              </p>
            </div>
            <Switch checked={isNewGuest} onCheckedChange={setIsNewGuest} />
          </div>

          {isNewGuest ? (
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="guest-name">Tên khách</Label>
                <Input
                  id="guest-name"
                  placeholder="Nhập tên khách"
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                />
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-3">
                  <Label>Bàn</Label>
                  <TablesDialog
                    onTableChoose={(table) => {
                      setSelectedTable(table)
                    }}
                  />
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
                  {selectedTable ? (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <Badge variant="secondary">Bàn {selectedTable.number}</Badge>
                      <span className="text-muted-foreground">{selectedTable.capacity} chỗ</span>
                      <span className="text-muted-foreground">Trạng thái: {getTableStatus(selectedTable.status)}</span>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Chưa chọn bàn.</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <GuestsDialog onGuestChoose={setSelectedGuest} />

              <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
                {selectedGuest ? (
                  <div className="flex items-start gap-3">
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UserRound className="size-5" />
                    </div>
                    <div className="space-y-1 text-sm">
                      <p className="font-medium">{selectedGuest.name}</p>
                      <p className="text-muted-foreground">ID: {selectedGuest.id}</p>
                      <p className="text-muted-foreground">Bàn: {selectedGuest.tableNumber ?? '-'}</p>
                      {selectedGuest.tableNumber === null && (
                        <p className="text-xs text-destructive">Không thể dùng khách này vì chưa được gán bàn.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Chưa chọn khách hiện có.</p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium">Món ăn</p>
                <p className="text-xs text-muted-foreground">Thêm món và điều chỉnh số lượng trước khi tạo đơn.</p>
              </div>
              <Badge variant="secondary">{totalItems} món</Badge>
            </div>

            {dishes.length === 0 ? (
              <div className="rounded-lg border border-border/60 p-6 text-center text-sm text-muted-foreground">
                Không tìm thấy món khả dụng.
              </div>
            ) : (
              <div className="space-y-3">
                {dishes.map((dish) => {
                  const quantity = quantityByDishId[dish.id] ?? 0
                  const isUnavailable = dish.status === MockDishStatus.Unavailable

                  return (
                    <DishOrderCard
                      key={dish.id}
                      dish={dish}
                      quantity={quantity}
                      isUnavailable={isUnavailable}
                      onIncrement={() => handleIncrement(dish.id)}
                      onDecrement={() => handleDecrement(dish.id)}
                    />
                  )
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Món đã chọn</span>
              <span className="font-medium tabular-nums">{totalItems}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Tổng tạm tính</span>
              <span className="font-semibold tabular-nums">{formatCurrency(totalPrice)}</span>
            </div>
          </div>

          <SubmitButton
            className="w-full justify-between"
            disabled={isNewGuest ? !canSubmitNewGuest : !canSubmitExistingGuest}
          >
            <span>Tạo đơn</span>
            <span>{formatCurrency(totalPrice)}</span>
          </SubmitButton>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function DishOrderCard({
  dish,
  quantity,
  isUnavailable,
  onIncrement,
  onDecrement,
}: {
  dish: MockDishType
  quantity: number
  isUnavailable: boolean
  onIncrement: () => void
  onDecrement: () => void
}) {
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
            <h3 className="line-clamp-1 text-sm font-semibold leading-snug text-foreground">{dish.name}</h3>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">
              {formatCurrency(dish.price)}
            </span>
          </div>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{dish.description}</p>
        </div>
        <div className="flex items-center justify-end gap-1 pt-0.5">
          {!isUnavailable && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className={cn(
                  'size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95',
                  quantity === 0 && 'invisible',
                )}
                onClick={onDecrement}
                aria-label={`Giảm số lượng ${dish.name}`}
              >
                <Minus className="size-3.5" strokeWidth={2} />
              </Button>

              <span
                className={cn(
                  'w-7 text-center text-sm font-semibold tabular-nums text-foreground transition-opacity duration-100',
                  quantity === 0 && 'invisible',
                )}
              >
                {quantity}
              </span>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-7 rounded-lg border-border/60 transition-transform duration-100 active:scale-95"
                onClick={onIncrement}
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
