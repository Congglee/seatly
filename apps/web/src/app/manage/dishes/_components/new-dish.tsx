import DishImageUpload from '@/app/manage/dishes/_components/dish-image-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { mockDishImageFallback } from '@/constants/mock-images'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { dishStatusOptions } from '@/constants/options'
import { MockDishStatus } from '@/constants/type'
import type { MockCreateDishBodyType, MockDishStatusType, MockDishType } from '@/schemas/dish.schema'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface NewDishProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (dish: MockDishType) => void
}

export default function NewDish({ open, onOpenChange, onCreate }: NewDishProps) {
  const form = useForm<MockCreateDishBodyType>({
    defaultValues: {
      name: '',
      price: 0,
      description: '',
      image: '',
      status: MockDishStatus.Hidden,
    },
  })

  const name = form.watch('name')

  const handleNewDishSheetOpenChange = (value: boolean) => {
    if (!value) {
      form.reset()
    }
    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit((values) => {
    const timestamp = new Date().toISOString()

    onCreate({
      id: `dish-${Date.now()}`,
      name: values.name.trim(),
      price: values.price,
      description: values.description.trim(),
      image: values.image || mockDishImageFallback,
      status: values.status ?? MockDishStatus.Hidden,
      createdAt: timestamp,
      updatedAt: timestamp,
    })

    toast.success('Thêm món mới thành công')

    form.reset()
    onOpenChange(false)
  })

  return (
    <Sheet open={open} onOpenChange={handleNewDishSheetOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Thêm món mới</SheetTitle>
          <SheetDescription>Tạo món mới để quản lý trong thực đơn.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" onReset={() => form.reset()} noValidate>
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
            <SubmitButton className="!mt-6 w-full">Tạo món</SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
