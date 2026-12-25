import AccountAvatarUpload from '@/components/account-avatar-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { accountAssignableRoleOptions, accountRoleOptions } from '@/constants/options'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useUpdateStaffAccountMutation } from '@/queries/use-accounts'
import type { StaffAccountRoleType, StaffAccountType } from '@seatly/shared'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

interface EditAccountProps {
  account: StaffAccountType | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface EditAccountFormValues {
  displayName: string
  email: string
  avatarUrl?: string
  role: StaffAccountRoleType
  changePassword: boolean
  password?: string
  confirmPassword?: string
}

interface EditAccountFormProps {
  account: StaffAccountType
  onSaved: () => void
}

function EditAccountForm({ account, onSaved }: EditAccountFormProps) {
  const router = useRouter()
  const { profile } = useAuth()
  const updateMutation = useUpdateStaffAccountMutation()
  const [formError, setFormError] = useState<string | null>(null)
  const [isAvatarUploading, setIsAvatarUploading] = useState(false)
  const isSelf = account.id === profile.membershipId
  const form = useForm<EditAccountFormValues>({
    defaultValues: {
      displayName: account.displayName,
      email: account.email,
      avatarUrl: account.avatarUrl ?? undefined,
      role: account.role,
      changePassword: false,
      password: '',
      confirmPassword: '',
    },
  })

  const changePassword = form.watch('changePassword')

  const onSubmit = form.handleSubmit(async (values) => {
    if (updateMutation.isPending || isAvatarUploading) return

    setFormError(null)

    try {
      await updateMutation.mutateAsync({
        id: account.id,
        body: {
          displayName: values.displayName.trim(),
          email: values.email.trim().toLowerCase(),
          avatarUrl: values.avatarUrl?.trim() || null,
          ...(isSelf ? {} : { role: values.role }),
          ...(changePassword && values.password ? { password: values.password } : {}),
        },
      })
      toast.success('Cập nhật tài khoản thành công')
      if (isSelf) router.refresh()
      onSaved()
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  })

  return (
    <Form {...form}>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-4 pt-4" noValidate>
        <FormField
          name="displayName"
          control={form.control}
          rules={{
            required: 'Họ và tên là bắt buộc',
            minLength: { value: 2, message: 'Họ và tên phải có ít nhất 2 ký tự' },
            maxLength: { value: 100, message: 'Họ và tên tối đa 100 ký tự' },
          }}
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="edit-account-name">Họ và tên</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  id="edit-account-name"
                  autoComplete="off"
                  placeholder="Nhập họ tên nhân viên"
                  maxLength={100}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="space-y-2">
          <Label>Ảnh đại diện</Label>
          <AccountAvatarUpload
            value={form.watch('avatarUrl')}
            onChange={(value) => form.setValue('avatarUrl', value, { shouldDirty: true })}
            originalValue={account.avatarUrl ?? undefined}
            fallbackText={form.watch('displayName')}
            disabled={updateMutation.isPending}
            onUploadingChange={setIsAvatarUploading}
          />
        </div>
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
                <Input
                  {...field}
                  id="edit-account-email"
                  type="email"
                  autoComplete="off"
                  placeholder="Nhập email nhân viên"
                />
              </FormControl>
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
                  id="edit-account-role"
                  value={field.value}
                  options={isSelf ? accountRoleOptions : accountAssignableRoleOptions}
                  onChange={(value) => form.setValue('role', value as StaffAccountRoleType, { shouldValidate: true })}
                  placeholder="Chọn vai trò"
                  emptyText="Không tìm thấy vai trò"
                  disabled={isSelf || updateMutation.isPending}
                />
              </FormControl>
              {isSelf ? (
                <FormDescription>Không thể tự thay đổi vai trò của tài khoản đang đăng nhập.</FormDescription>
              ) : null}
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
                      form.setValue('password', '')
                      form.setValue('confirmPassword', '')
                    }
                  }}
                  disabled={updateMutation.isPending}
                />
              </FormControl>
            </FormItem>
          )}
        />
        {changePassword ? (
          <>
            <FormField
              name="password"
              control={form.control}
              rules={{
                required: 'Mật khẩu mới là bắt buộc',
                minLength: { value: 6, message: 'Mật khẩu tối thiểu 6 ký tự' },
                maxLength: { value: 100, message: 'Mật khẩu tối đa 100 ký tự' },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="edit-account-password">Mật khẩu mới</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="edit-account-password"
                      type="password"
                      autoComplete="new-password"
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
              rules={{
                required: 'Xác nhận mật khẩu mới là bắt buộc',
                validate: (value) => value === form.getValues('password') || 'Mật khẩu xác nhận không khớp',
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="edit-account-confirm-password">Xác nhận mật khẩu mới</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="edit-account-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Nhập lại mật khẩu mới"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </>
        ) : null}
        {formError ? (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}
        <SubmitButton className="!mt-6 w-full" isLoading={updateMutation.isPending} disabled={isAvatarUploading}>
          Lưu thay đổi
        </SubmitButton>
      </form>
    </Form>
  )
}

export default function EditAccount({ account, open, onOpenChange }: EditAccountProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Chỉnh sửa tài khoản</SheetTitle>
          <SheetDescription>Cập nhật thông tin nhân viên và điều chỉnh vai trò truy cập.</SheetDescription>
        </SheetHeader>
        {account && <EditAccountForm key={account.id} account={account} onSaved={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}
