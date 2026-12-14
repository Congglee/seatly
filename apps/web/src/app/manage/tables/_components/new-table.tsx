import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { tableStatusOptions } from '@/constants/options'
import { MockTableStatus } from '@/constants/type'
import type { MockCreateTableBodyType, MockTableStatusType, MockTableType } from '@/schemas/table.schema'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface NewTableProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (table: MockTableType) => void
}

export default function NewTable({ open, onOpenChange, onCreate }: NewTableProps) {
  const form = useForm<MockCreateTableBodyType>({
    defaultValues: {
      number: 0,
      capacity: 2,
      status: MockTableStatus.Hidden,
    },
  })

  const handleResetAddTableForm = () => {
    form.reset()
  }

  const handleNewTableSheetOpenChange = (value: boolean) => {
    if (!value) {
      handleResetAddTableForm()
    }
    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit((values) => {
    const timestamp = new Date().toISOString()

    onCreate({
      number: values.number,
      capacity: values.capacity,
      status: values.status ?? MockTableStatus.Hidden,
      token: `table-${values.number}-token`,
      createdAt: timestamp,
      updatedAt: timestamp,
      isOccupied: false,
    })

    toast.success('Thêm bàn mới thành công')

    handleResetAddTableForm()
    onOpenChange(false)
  })

  return (
    <Sheet open={open} onOpenChange={handleNewTableSheetOpenChange}>
      <SheetContent className="space-y-4 w-full sm:max-w-lg overflow-y-auto scroll">
        <SheetHeader>
          <SheetTitle>Thêm bàn mới</SheetTitle>
          <SheetDescription>Tạo bàn mới để theo dõi và phục vụ khách.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" onReset={handleResetAddTableForm} noValidate>
            <FormField
              name="number"
              control={form.control}
              rules={{ validate: (value) => value > 0 || 'Số bàn phải lớn hơn 0' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="number">Số bàn</FormLabel>
                  <FormControl>
                    <Input
                      id="number"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      type="number"
                      min={1}
                      placeholder="Nhập số bàn"
                      value={field.value}
                      onChange={(event) => field.onChange(Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="capacity"
              control={form.control}
              rules={{ validate: (value) => value > 0 || 'Sức chứa phải lớn hơn 0' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="capacity">Sức chứa</FormLabel>
                  <FormControl>
                    <Input
                      id="capacity"
                      name={field.name}
                      ref={field.ref}
                      onBlur={field.onBlur}
                      type="number"
                      min={1}
                      placeholder="Nhập sức chứa"
                      value={field.value}
                      onChange={(event) => field.onChange(Number(event.target.value))}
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
                      options={tableStatusOptions}
                      onChange={(value) => field.onChange(value as MockTableStatusType)}
                      placeholder="Chọn trạng thái"
                      emptyText="Không tìm thấy trạng thái"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SubmitButton className="!mt-6 w-full">Tạo bàn</SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
