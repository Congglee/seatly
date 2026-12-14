import DishImageUpload from '@/app/manage/dishes/_components/dish-image-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { dishStatusOptions } from '@/constants/options'
import { MockDishStatus } from '@/constants/type'
import type { MockDishStatusType, MockDishType, MockUpdateDishBodyType } from '@/schemas/dish.schema'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface EditDishProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dish: MockDishType | null
  onUpdate: (dish: MockDishType) => void
}

export default function EditDish({ open, onOpenChange, dish, onUpdate }: EditDishProps) {
  const form = useForm<MockUpdateDishBodyType>({
    defaultValues: {
      name: '',
      price: 0,
      description: '',
      image: '',
      status: MockDishStatus.Hidden,
    },
  })

  const name = form.watch('name')

  const [originalImage, setOriginalImage] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (!open || !dish) return

    const { name, price, description, image, status } = dish
    setOriginalImage(image)
    form.reset({ name, price, description, image, status })
  }, [open, dish, form])

  const handleResetEditDishForm = () => {
    form.reset()
    setOriginalImage(undefined)
    onOpenChange(false)
  }

  const onSubmit = form.handleSubmit((values) => {
    if (!dish) return

    onUpdate({
      ...dish,
      name: values.name.trim(),
      price: values.price,
      description: values.description.trim(),
      image: values.image || dish.image,
      status: values.status ?? dish.status,
      updatedAt: new Date().toISOString(),
    })

    toast.success('Cập nhật món thành công')

    form.reset()
    onOpenChange(false)
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          handleResetEditDishForm()
        } else {
          onOpenChange(value)
        }
      }}
    >
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Chỉnh sửa món</SheetTitle>
          <SheetDescription>Cập nhật thông tin món trong thực đơn.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" noValidate>
            <FormField
              name="name"
              control={form.control}
              rules={{ required: 'Tên món là bắt buộc' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="name">Tên món</FormLabel>
                  <FormControl>
                    <Input {...field} id="name" placeholder="Nhập tên món" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="price"
              control={form.control}
              rules={{
                validate: (value) => value > 0 || 'Giá món phải lớn hơn 0',
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="price">Giá (VND)</FormLabel>
                  <FormControl>
                    <Input
                      id="price"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      type="number"
                      min={1}
                      placeholder="Nhập giá món (VND)"
                      value={field.value}
                      onChange={(event) => field.onChange(Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="image"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ảnh món</FormLabel>
                  <DishImageUpload
                    value={field.value || undefined}
                    onChange={(value) => field.onChange(value ?? '')}
                    altText={name}
                    originalValue={originalImage}
                  />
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
                      options={dishStatusOptions}
                      onChange={(value) => field.onChange(value as MockDishStatusType)}
                      placeholder="Chọn trạng thái"
                      emptyText="Không tìm thấy trạng thái"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="description"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="description">Mô tả</FormLabel>
                  <FormControl>
                    <Textarea {...field} id="description" placeholder="Nhập mô tả món" className="min-h-28" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SubmitButton className="!mt-6 w-full">Lưu thay đổi</SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
