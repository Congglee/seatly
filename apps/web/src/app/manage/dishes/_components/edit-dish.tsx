import DishImageUpload from '@/app/manage/dishes/_components/dish-image-upload'
import DishOptionsEditor from '@/app/manage/dishes/_components/dish-options-editor'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { StaffRole, type StaffRoleType } from '@/constants/auth'
import { dishStatusOptions } from '@/constants/options'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useUpdateMenuItemMutation } from '@/queries/use-menu'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  createMenuItemBodySchema,
  type CreateMenuItemBodyType,
  type MenuCategoryType,
  type MenuItemType,
} from '@seatly/shared'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface EditDishProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dish: MenuItemType | null
  categories: MenuCategoryType[]
  role: StaffRoleType
}

export default function EditDish({ open, onOpenChange, dish, categories, role }: EditDishProps) {
  const updateDishMutation = useUpdateMenuItemMutation()
  const form = useForm<CreateMenuItemBodyType>({
    resolver: zodResolver(createMenuItemBodySchema),
    defaultValues: {
      categoryId: '',
      name: '',
      description: '',
      imageUrl: '',
      priceVnd: 0,
      prepMinutes: 1,
      status: 'ACTIVE',
    },
  })
  const name = form.watch('name')
  const serverErrorMessage = form.formState.errors.root?.server?.message

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: category.name, value: category.id })),
    [categories],
  )

  const statusOptions = useMemo(() => {
    if (role === StaffRole.OWNER) {
      return dishStatusOptions
    }

    if (dish?.status === 'HIDDEN') {
      return dishStatusOptions.filter((option) => option.value === 'HIDDEN')
    }

    return dishStatusOptions.filter((option) => option.value !== 'HIDDEN')
  }, [dish?.status, role])

  useEffect(() => {
    if (!open || !dish) return

    form.reset({
      categoryId: dish.categoryId,
      name: dish.name,
      description: dish.description ?? '',
      imageUrl: dish.imageUrl ?? '',
      priceVnd: dish.priceVnd,
      prepMinutes: dish.prepMinutes,
      status: dish.status,
    })
  }, [dish, form, open])

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      form.reset()
    }
    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit(
    async (values) => {
      if (!dish || updateDishMutation.isPending) return

      form.clearErrors('root')

      try {
        await updateDishMutation.mutateAsync({
          id: dish.id,
          body: {
            ...values,
            description: values.description?.trim() || null,
            imageUrl: values.imageUrl?.trim() || null,
          },
        })
        toast.success('Cập nhật món thành công')
        onOpenChange(false)
      } catch (error) {
        form.setError('root.server', { type: 'server', message: getApiErrorMessage(error) })
      }
    },
    () => {
      form.clearErrors('root')
    },
  )

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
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
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="name">Tên món</FormLabel>
                  <FormControl>
                    <Input {...field} id="name" autoComplete="off" placeholder="Nhập tên món" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="categoryId"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Danh mục</FormLabel>
                  <FormControl>
                    <Combobox
                      value={field.value}
                      options={categoryOptions}
                      onChange={field.onChange}
                      placeholder="Chọn danh mục"
                      emptyText="Không tìm thấy danh mục"
                      hasSearchCombobox
                      searchPlaceholder="Tìm danh mục..."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                name="priceVnd"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="priceVnd">Giá (VND)</FormLabel>
                    <FormControl>
                      <Input
                        id="priceVnd"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        type="number"
                        min={0}
                        step={1000}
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
                name="prepMinutes"
                control={form.control}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="prepMinutes">Thời gian chuẩn bị (phút)</FormLabel>
                    <FormControl>
                      <Input
                        id="prepMinutes"
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        type="number"
                        min={1}
                        placeholder="Nhập thời gian"
                        value={field.value}
                        onChange={(event) => field.onChange(Number(event.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              name="imageUrl"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ảnh món</FormLabel>
                  <DishImageUpload
                    value={field.value ?? ''}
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
                      id="status"
                      value={field.value}
                      options={statusOptions}
                      onChange={field.onChange}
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
                    <Textarea
                      {...field}
                      value={field.value ?? ''}
                      id="description"
                      placeholder="Nhập mô tả món"
                      className="min-h-28"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {dish ? <DishOptionsEditor itemId={dish.id} options={dish.options} /> : null}
            {serverErrorMessage ? (
              <Alert variant="destructive">
                <WarningCircleIcon />
                <AlertDescription>{serverErrorMessage}</AlertDescription>
              </Alert>
            ) : null}
            <SubmitButton className="!mt-6 w-full" isLoading={updateDishMutation.isPending}>
              Lưu thay đổi
            </SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
