import AccountAvatarUpload from '@/components/account-avatar-upload'
import Combobox from '@/components/combobox'
import SubmitButton from '@/components/submit-button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { StaffRole } from '@/constants/auth'
import { accountAssignableRoleOptions } from '@/constants/options'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useCreateStaffAccountMutation } from '@/queries/use-accounts'
import type { CreateStaffAccountBodyType, StaffAccountRoleType } from '@seatly/shared'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'

type NewAccountFormValues = CreateStaffAccountBodyType & {
  confirmPassword: string
}

interface NewAccountProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const defaultValues: NewAccountFormValues = {
  displayName: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: StaffRole.EMPLOYEE,
  avatarUrl: undefined,
}

export default function NewAccount({ open, onOpenChange }: NewAccountProps) {
  const createMutation = useCreateStaffAccountMutation()
  const [formError, setFormError] = useState<string | null>(null)
  const [isAvatarUploading, setIsAvatarUploading] = useState(false)
  const form = useForm<NewAccountFormValues>({
    defaultValues,
  })

  const handleResetNewAccountForm = () => {
    form.reset(defaultValues)
    setFormError(null)
    setIsAvatarUploading(false)
  }

  const handleSheetOpenChange = (value: boolean) => {
    if (!value) {
      handleResetNewAccountForm()
    }

    onOpenChange(value)
  }

  const onSubmit = form.handleSubmit(async (values) => {
    if (createMutation.isPending || isAvatarUploading) return

    setFormError(null)

    try {
      await createMutation.mutateAsync({
        displayName: values.displayName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        role: values.role,
        avatarUrl: values.avatarUrl?.trim() || null,
      })
      toast.success('Tạo tài khoản thành công')
      handleSheetOpenChange(false)
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  })

  return (
    <Sheet open={open} onOpenChange={handleSheetOpenChange}>
      <SheetContent className="scroll w-full space-y-4 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Thêm tài khoản</SheetTitle>
          <SheetDescription>Tạo tài khoản nhân viên mới cho hoạt động quản trị.</SheetDescription>
        </SheetHeader>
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
                  <FormLabel htmlFor="account-name">Họ và tên</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="account-name"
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
                value={form.watch('avatarUrl') ?? undefined}
                onChange={(value) => form.setValue('avatarUrl', value, { shouldDirty: true })}
                fallbackText={form.watch('displayName')}
                disabled={createMutation.isPending}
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
                  <FormLabel htmlFor="account-email">Địa chỉ email</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="account-email"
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
                  <FormLabel>Vai trò</FormLabel>
                  <FormControl>
                    <Combobox
                      value={field.value}
                      options={accountAssignableRoleOptions}
                      onChange={(value) =>
                        form.setValue('role', value as StaffAccountRoleType, { shouldValidate: true })
                      }
                      placeholder="Chọn vai trò"
                      emptyText="Không tìm thấy vai trò"
                      disabled={createMutation.isPending}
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
                maxLength: { value: 100, message: 'Mật khẩu tối đa 100 ký tự' },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-password">Mật khẩu</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="account-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Nhập mật khẩu"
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
                required: 'Xác nhận mật khẩu là bắt buộc',
                validate: (value) => value === form.getValues('password') || 'Mật khẩu xác nhận không khớp',
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel htmlFor="account-confirm-password">Xác nhận mật khẩu</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      id="account-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Nhập lại mật khẩu"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {formError ? (
              <Alert variant="destructive">
                <WarningCircleIcon />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            ) : null}
            <SubmitButton className="!mt-6 w-full" isLoading={createMutation.isPending} disabled={isAvatarUploading}>
              Tạo tài khoản
            </SubmitButton>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
