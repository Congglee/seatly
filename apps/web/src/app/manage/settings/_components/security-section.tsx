import SettingsSection from '@/app/manage/settings/_components/settings-section'
import SubmitButton from '@/components/submit-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { KeyRound } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

interface SecurityFormState {
  oldPassword: string
  password: string
  confirmPassword: string
}

type SecurityFormErrors = Partial<Record<keyof SecurityFormState, string>>

const emptyForm: SecurityFormState = {
  oldPassword: '',
  password: '',
  confirmPassword: '',
}

export default function SecuritySection() {
  const [values, setValues] = useState<SecurityFormState>(emptyForm)
  const [errors, setErrors] = useState<SecurityFormErrors>({})

  const handleFieldChange = (field: keyof SecurityFormState, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleResetChangePasswordForm = () => {
    setValues(emptyForm)
    setErrors({})
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: SecurityFormErrors = {}

    if (values.oldPassword.length < 6) {
      nextErrors.oldPassword = 'Mật khẩu hiện tại phải có ít nhất 6 ký tự'
    }

    if (values.password.length < 6) {
      nextErrors.password = 'Mật khẩu mới phải có ít nhất 6 ký tự'
    }

    if (values.confirmPassword.length < 6) {
      nextErrors.confirmPassword = 'Mật khẩu xác nhận phải có ít nhất 6 ký tự'
    } else if (values.password && values.confirmPassword !== values.password) {
      nextErrors.confirmPassword = 'Mật khẩu mới xác nhận không khớp'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    toast.success('Cập nhật mật khẩu thành công')
    handleResetChangePasswordForm()
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <SettingsSection
        title="Mật khẩu & bảo mật"
        description="Chọn mật khẩu mạnh để bảo vệ tài khoản của bạn."
        icon={KeyRound}
        footer={
          <>
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={handleResetChangePasswordForm}>
              Hủy
            </Button>
            <SubmitButton className="w-full sm:w-auto">Cập nhật mật khẩu</SubmitButton>
          </>
        }
      >
        <div className="grid max-w-xl gap-5">
          <div className="space-y-2">
            <Label htmlFor="settings-old-password">Mật khẩu hiện tại</Label>
            <Input
              id="settings-old-password"
              type="password"
              value={values.oldPassword}
              placeholder="Nhập mật khẩu hiện tại"
              aria-invalid={Boolean(errors.oldPassword)}
              onChange={(event) => handleFieldChange('oldPassword', event.target.value)}
            />
            {errors.oldPassword ? <p className="text-sm text-destructive">{errors.oldPassword}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-new-password">Mật khẩu mới</Label>
            <Input
              id="settings-new-password"
              type="password"
              value={values.password}
              placeholder="Ít nhất 6 ký tự"
              aria-invalid={Boolean(errors.password)}
              onChange={(event) => handleFieldChange('password', event.target.value)}
            />
            {errors.password ? <p className="text-sm text-destructive">{errors.password}</p> : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-confirm-password">Xác nhận mật khẩu mới</Label>
            <Input
              id="settings-confirm-password"
              type="password"
              value={values.confirmPassword}
              placeholder="Nhập lại mật khẩu mới"
              aria-invalid={Boolean(errors.confirmPassword)}
              onChange={(event) => handleFieldChange('confirmPassword', event.target.value)}
            />
            {errors.confirmPassword ? <p className="text-sm text-destructive">{errors.confirmPassword}</p> : null}
          </div>
        </div>
      </SettingsSection>
    </form>
  )
}
