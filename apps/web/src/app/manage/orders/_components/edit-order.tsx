import { DishesDialog } from '@/app/manage/orders/_components/dishes-dialog'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { mockDishes } from '@/constants/mock-data'
import { orderStatusOptions } from '@/constants/options'
import type { MockOrderStatusValue } from '@/constants/type'
import { formatCurrency } from '@/lib/utils/currency'
import type { MockOrderType, MockUpdateOrderBodyType } from '@/schemas/order.schema'
import { UtensilsCrossed } from 'lucide-react'
import Image from 'next/image'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

type SelectedDish = {
  id: string
  name: string
  price: number
  image: string
  description: string
}

interface EditOrderProps {
  order: MockOrderType | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated?: (order: MockOrderType) => void
}

export default function EditOrder({ order, open, onOpenChange, onUpdated }: EditOrderProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Chỉnh sửa đơn hàng</SheetTitle>
          <SheetDescription>Cập nhật thông tin đơn hàng.</SheetDescription>
        </SheetHeader>
        {order && (
          <EditOrderForm
            key={order.id}
            order={order}
            onUpdated={(nextOrder) => {
              onUpdated?.(nextOrder)
              onOpenChange(false)
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

interface EditOrderFormProps {
  order: MockOrderType
  onUpdated: (order: MockOrderType) => void
}

function EditOrderForm({ order, onUpdated }: EditOrderFormProps) {
  const [selectedDish, setSelectedDish] = useState<SelectedDish | null>(order.dishSnapshot)

  const form = useForm<MockUpdateOrderBodyType>({
    defaultValues: {
      status: order.status,
      dishId: order.dishSnapshot.dishId ?? '',
      quantity: order.quantity,
    },
  })

  const onSubmit = form.handleSubmit((values) => {
    const chosenDish = mockDishes.find((dish) => dish.id === values.dishId)
    const dishSnapshot = chosenDish
      ? {
          id: `snapshot-${chosenDish.id}`,
          name: chosenDish.name,
          price: chosenDish.price,
          image: chosenDish.image,
          description: chosenDish.description,
          status: chosenDish.status,
          dishId: chosenDish.id,
          createdAt: chosenDish.createdAt,
          updatedAt: chosenDish.updatedAt,
        }
      : order.dishSnapshot

    onUpdated({
      ...order,
      dishSnapshotId: dishSnapshot.id,
      dishSnapshot,
      quantity: Math.max(1, Number(values.quantity) || 1),
      status: values.status,
      updatedAt: new Date().toISOString(),
    })

    toast.success('Cập nhật đơn hàng thành công')
  })

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-4 pt-4" noValidate>
        <FormField
          name="dishId"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Món ăn</FormLabel>
              {selectedDish ? (
                <div className="flex items-start gap-3 rounded-lg border border-border/60 bg-muted/30 p-3">
                  <Image
                    src={selectedDish.image}
                    alt={selectedDish.name}
                    width={64}
                    height={64}
                    className="size-16 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-sm font-semibold leading-snug">{selectedDish.name}</p>
                    <p className="text-sm font-medium tabular-nums text-primary">
                      {formatCurrency(selectedDish.price)}
                    </p>
                    {selectedDish.description && (
                      <p className="line-clamp-2 text-xs text-muted-foreground">{selectedDish.description}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center rounded-lg border border-dashed border-border py-6">
                  <div className="text-center">
                    <UtensilsCrossed className="mx-auto size-8 text-muted-foreground/50" />
                    <p className="mt-2 text-sm text-muted-foreground">Chưa chọn món</p>
                  </div>
                </div>
              )}
              <DishesDialog
                onDishChoose={(dish) => {
                  field.onChange(dish.id)
                  setSelectedDish(dish)
                }}
                onResetDish={() => {
                  field.onChange(order.dishSnapshot.dishId ?? '')
                  setSelectedDish(order.dishSnapshot)
                }}
                canReset={Boolean(order.dishSnapshot.dishId)}
              />
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="quantity"
          control={form.control}
          rules={{ min: { value: 1, message: 'Số lượng tối thiểu là 1' } }}
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="quantity">Số lượng</FormLabel>
              <FormControl>
                <Input
                  id="quantity"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="Nhập số lượng"
                  value={field.value}
                  onChange={(event) => {
                    const value = event.target.value
                    const numberValue = Number(value)

                    if (Number.isNaN(numberValue)) {
                      return
                    }

                    field.onChange(numberValue)
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="status"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="status">Trạng thái</FormLabel>
              <FormControl>
                <Combobox
                  value={field.value}
                  options={orderStatusOptions}
                  onChange={(value) => form.setValue('status', value as MockOrderStatusValue)}
                  placeholder="Chọn trạng thái"
                  emptyText="Không tìm thấy trạng thái"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <SubmitButton className="!mt-6 w-full">Lưu thay đổi</SubmitButton>
      </form>
    </Form>
  )
}
