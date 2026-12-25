'use client'

import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { StaffRole, type StaffRoleType } from '@/constants/auth'
import { tableStatusOptions } from '@/constants/options'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useCreateTableMutation } from '@/queries/use-tables'
import type { CreateTableBodyType, DiningTableStatus } from '@seatly/shared'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface NewTableProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: StaffRoleType
}

interface FormValues {
  name: string
  capacity: number
  status: DiningTableStatus
}

const defaultValues: FormValues = {
  name: '',
  capacity: 4,
  status: 'ACTIVE',
}

export default function NewTable({ open, onOpenChange, role }: NewTableProps) {
  const createTableMutation = useCreateTableMutation()
  const form = useForm<FormValues>({ defaultValues })
  const [serverError, setServerError] = useState<string | null>(null)
  const isOwner = role === StaffRole.OWNER
  const statusOptions = useMemo(() => tableStatusOptions, [])

  const handleOpenChange = (value: boolean) => {
    if (!value) {
      form.reset(defaultValues)
      setServerError(null)
    }
    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    if (createTableMutation.isPending) return

    const name = values.name.trim()

    if (!name) {
      form.setError('name', { message: 'Vui lòng nhập tên bàn' })
      return
    }

    if (values.capacity <= 0) {
      form.setError('capacity', { message: 'Sức chứa phải lớn hơn 0' })
      return
    }

    setServerError(null)

    try {
      const body: CreateTableBodyType = {
        name,
        capacity: values.capacity,
        ...(isOwner ? { status: values.status } : {}),
      }
      await createTableMutation.mutateAsync(body)
      toast.success('Thêm bàn mới thành công')
      form.reset(defaultValues)
      onOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setServerError(message)
      toast.error(message)
    }
  })

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Thêm bàn mới</SheetTitle>
          <SheetDescription>Tạo bàn mới để theo dõi và phục vụ khách.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" onReset={() => handleOpenChange(false)} noValidate>
            <FormField
              name="name"
              control={form.control}
              rules={{ required: 'Tên bàn là bắt buộc' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="name">Tên bàn</FormLabel>
                  <FormControl>
                    <Input {...field} id="name" autoComplete="off" placeholder="Ví dụ: Bàn 11" maxLength={40} />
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
                      inputMode="numeric"
                      min={1}
                      max={100}
                      placeholder="Nhập sức chứa"
                      value={field.value}
                      onChange={(event) => field.onChange(Number(event.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {isOwner ? (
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
                        onChange={(value) => field.onChange(value as DiningTableStatus)}
                        placeholder="Chọn trạng thái"
                        emptyText="Không tìm thấy trạng thái"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            {serverError ? (
              <Alert variant="destructive">
                <WarningCircleIcon />
                <AlertDescription>{serverError}</AlertDescription>
              </Alert>
            ) : null}
            <SubmitButton className="!mt-6 w-full" isLoading={createTableMutation.isPending}>
              Tạo bàn
            </SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
