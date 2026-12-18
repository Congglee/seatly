import AccountAvatarUpload from '@/components/account-avatar-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { accountRoleOptions } from '@/constants/options'
import { mockCurrentAccount } from '@/constants/mock-data'
import { MockRole } from '@/constants/type'
import type { MockAccountType, MockCreateEmployeeAccountBodyType } from '@/schemas/account.schema'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

type NewAccountFormValues = MockCreateEmployeeAccountBodyType & {
  role: MockAccountType['role']
}

interface NewAccountProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (account: MockAccountType) => void
}

const defaultValues: NewAccountFormValues = {
  name: '',
  email: '',
  avatar: undefined,
  password: '',
  confirmPassword: '',
  role: MockRole.Employee,
}

export default function NewAccount({ open, onOpenChange, onCreated }: NewAccountProps) {
  const form = useForm<NewAccountFormValues>({
    defaultValues,
  })

  const handleResetNewAccountForm = () => {
    form.reset(defaultValues)
  }

  const handleSheetOpenChange = (value: boolean) => {
    if (!value) {
      handleResetNewAccountForm()
    }

    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit((values) => {
    const now = new Date().toISOString()

    onCreated?.({
      id: `acc-local-${Date.now()}`,
      name: values.name.trim(),
      email: values.email.trim(),
      role: values.role,
      avatar: values.avatar?.trim() ? values.avatar : null,
      ownerId: mockCurrentAccount.id,
      createdAt: now,
      updatedAt: now,
    })

    toast.success('Tạo tài khoản thành công')
    handleSheetOpenChange(false)
  })

  return (
    <Sheet open={open} onOpenChange={handleSheetOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Thêm tài khoản</SheetTitle>
          <SheetDescription>Tạo tài khoản nhân viên mới cho hoạt động quản trị.</SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4 pt-4" noValidate>
            <FormField
              name="name"
              control={form.control}
              rules={{ required: 'Họ và tên là bắt buộc' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-name">Họ và tên</FormLabel>
                  <FormControl>
                    <Input {...field} id="account-name" placeholder="Nhập họ tên nhân viên" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="email"
              control={form.control}
              rules={{
                required: 'Email là bắt buộc',
                pattern: { value: /^\S+@\S+$/i, message: 'Email không hợp lệ' },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-email">Địa chỉ email</FormLabel>
                  <FormControl>
                    <Input {...field} id="account-email" type="email" placeholder="Nhập email nhân viên" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="avatar"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ảnh đại diện</FormLabel>
                  <FormControl>
                    <AccountAvatarUpload
                      value={field.value}
                      onChange={field.onChange}
                      fallbackText={form.watch('name')}
                    />
                  </FormControl>
                  <FormDescription>Tải ảnh đại diện cho tài khoản nhân viên.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="role"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Vai trò</FormLabel>
                  <FormControl>
                    <Combobox
                      value={field.value}
                      options={accountRoleOptions}
                      onChange={(value) => form.setValue('role', value as MockAccountType['role'])}
                      placeholder="Chọn vai trò"
                      emptyText="Không tìm thấy vai trò"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="password"
              control={form.control}
              rules={{
                required: 'Mật khẩu là bắt buộc',
                minLength: { value: 6, message: 'Mật khẩu tối thiểu 6 ký tự' },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-password">Mật khẩu</FormLabel>
                  <FormControl>
                    <Input {...field} id="account-password" type="password" placeholder="Nhập mật khẩu" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="confirmPassword"
              control={form.control}
              rules={{
                required: 'Xác nhận mật khẩu là bắt buộc',
                validate: (value) => value === form.getValues('password') || 'Mật khẩu xác nhận không khớp',
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-confirm-password">Xác nhận mật khẩu</FormLabel>
                  <FormControl>
                    <Input {...field} id="account-confirm-password" type="password" placeholder="Nhập lại mật khẩu" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SubmitButton className="!mt-6 w-full">Tạo tài khoản</SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
