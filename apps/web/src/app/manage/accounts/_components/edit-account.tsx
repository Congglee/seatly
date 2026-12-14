import AccountAvatarUpload from '@/components/account-avatar-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { accountRoleOptions } from '@/constants/options'
import { MockRole } from '@/constants/type'
import type { MockAccountType, MockUpdateEmployeeAccountBodyType } from '@/schemas/account.schema'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface EditAccountProps {
  account: MockAccountType | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated?: (account: MockAccountType) => void
}

export default function EditAccount({ account, open, onOpenChange, onUpdated }: EditAccountProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Chỉnh sửa tài khoản</SheetTitle>
          <SheetDescription>Cập nhật thông tin nhân viên và điều chỉnh vai trò truy cập.</SheetDescription>
        </SheetHeader>
        {account && (
          <EditAccountForm
            key={account.id}
            account={account}
            onUpdated={(nextAccount) => {
              onUpdated?.(nextAccount)
              onOpenChange(false)
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

interface EditAccountFormProps {
  account: MockAccountType
  onUpdated: (account: MockAccountType) => void
}

function EditAccountForm({ account, onUpdated }: EditAccountFormProps) {
  const form = useForm<MockUpdateEmployeeAccountBodyType>({
    defaultValues: {
      name: account.name,
      email: account.email,
      avatar: account.avatar ?? undefined,
      changePassword: false,
      password: undefined,
      confirmPassword: undefined,
      role: account.role,
    },
  })

  const changePassword = form.watch('changePassword')

  const onSubmit = form.handleSubmit((values) => {
    const now = new Date().toISOString()
    const nextAvatar = values.avatar?.trim() ? values.avatar : null

    onUpdated({
      ...account,
      name: values.name.trim(),
      email: values.email.trim(),
      avatar: nextAvatar,
      role: values.role ?? MockRole.Employee,
      updatedAt: now,
    })

    toast.success('Cập nhật tài khoản thành công')
  })

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="space-y-4 pt-4" noValidate>
        <FormField
          name="name"
          control={form.control}
          rules={{ required: 'Họ và tên là bắt buộc' }}
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="edit-account-name">Họ và tên</FormLabel>
              <FormControl>
                <Input {...field} id="edit-account-name" placeholder="Nhập họ tên nhân viên" />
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
              <FormLabel htmlFor="edit-account-email">Địa chỉ email</FormLabel>
              <FormControl>
                <Input {...field} id="edit-account-email" type="email" placeholder="Nhập email nhân viên" />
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
                  originalValue={account.avatar ?? undefined}
                  fallbackText={form.watch('name')}
                />
              </FormControl>
              <FormDescription>Tải lên hoặc thay ảnh đại diện hiển thị trong danh sách nhân viên.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          name="role"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="edit-account-role">Vai trò</FormLabel>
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
          name="changePassword"
          control={form.control}
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border border-border/60 p-4">
              <div className="space-y-1">
                <FormLabel className="text-sm">Đổi mật khẩu</FormLabel>
                <FormDescription>Bật tùy chọn này để đặt mật khẩu mới cho tài khoản.</FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={(value) => {
                    field.onChange(value)
                    if (!value) {
                      form.setValue('password', undefined)
                      form.setValue('confirmPassword', undefined)
                    }
                  }}
                />
              </FormControl>
            </FormItem>
          )}
        />
        {changePassword && (
          <>
            <FormField
              name="password"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="edit-account-password">Mật khẩu mới</FormLabel>
                  <FormControl>
                    <Input
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(event.target.value || undefined)}
                      id="edit-account-password"
                      type="password"
                      placeholder="Nhập mật khẩu mới"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="confirmPassword"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="edit-account-confirm-password">Xác nhận mật khẩu mới</FormLabel>
                  <FormControl>
                    <Input
                      value={field.value ?? ''}
                      onChange={(event) => field.onChange(event.target.value || undefined)}
                      id="edit-account-confirm-password"
                      type="password"
                      placeholder="Nhập lại mật khẩu mới"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        )}
        <SubmitButton className="!mt-6 w-full">Lưu thay đổi</SubmitButton>
      </form>
    </Form>
  )
}
