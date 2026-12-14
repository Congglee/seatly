import SettingsSection from '@/app/manage/settings/_components/settings-section'
import AccountAvatarUpload from '@/components/account-avatar-upload'
import SubmitButton from '@/components/submit-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mockCurrentAccount } from '@/constants/mock-data'
import { MockRole } from '@/constants/type'
import { Lock, ShieldCheck, UserCog } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

const roleLabels: Record<string, string> = {
  [MockRole.Owner]: 'Chủ quán',
  [MockRole.Employee]: 'Nhân viên',
}

export default function ProfileSection() {
  const account = mockCurrentAccount

  const [name, setName] = useState(account.name)
  const [avatar, setAvatar] = useState<string | undefined>(account.avatar ?? undefined)
  const [nameError, setNameError] = useState<string | null>(null)
  const [avatarKey, setAvatarKey] = useState(0)

  const originalAvatar = account.avatar ?? undefined
  const isOwner = account.role === MockRole.Owner

  const handleResetProfileForm = () => {
    setName(account.name)
    setAvatar(originalAvatar)
    setNameError(null)
    setAvatarKey((current) => current + 1)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = name.trim()

    if (trimmedName.length < 2) {
      setNameError('Tên hiển thị phải có ít nhất 2 ký tự')
      return
    }

    setNameError(null)
    toast.success('Cập nhật hồ sơ thành công')
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      <SettingsSection
        title="Hồ sơ"
        description="Cập nhật cách tài khoản của bạn hiển thị trong hệ thống."
        icon={UserCog}
        footer={
          <>
            <Button type="button" variant="ghost" className="w-full sm:w-auto" onClick={handleResetProfileForm}>
              Đặt lại
            </Button>
            <SubmitButton className="w-full sm:w-auto">Lưu thay đổi</SubmitButton>
          </>
        }
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,260px)_1fr] lg:gap-8">
          <div className="space-y-3">
            <Label>Ảnh hồ sơ</Label>
            <AccountAvatarUpload
              key={avatarKey}
              value={avatar}
              onChange={setAvatar}
              originalValue={originalAvatar}
              fallbackText={name}
            />
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="settings-name">Tên hiển thị</Label>
              <Input
                id="settings-name"
                value={name}
                placeholder="Nhập họ tên của bạn"
                aria-invalid={Boolean(nameError)}
                onChange={(event) => {
                  setName(event.target.value)
                  if (nameError) setNameError(null)
                }}
              />
              <p className="text-sm text-muted-foreground">
                Tên này hiển thị với đội ngũ của bạn và trong nhật ký hoạt động.
              </p>
              {nameError ? <p className="text-sm text-destructive">{nameError}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-email">Địa chỉ email</Label>
              <div className="relative">
                <Input
                  id="settings-email"
                  type="email"
                  value={account.email}
                  readOnly
                  disabled
                  className="pr-10"
                  placeholder="you@example.com"
                />
                <Lock className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">Email dùng để đăng nhập và không thể thay đổi tại đây.</p>
            </div>

            <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border/60 bg-background text-muted-foreground">
                  <ShieldCheck className="size-4" />
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Vai trò truy cập</p>
                  <p className="text-xs text-muted-foreground">
                    Quyết định những gì bạn có thể quản lý trong hệ thống.
                  </p>
                </div>
              </div>
              <Badge variant={isOwner ? 'default' : 'secondary'} className="w-fit">
                {roleLabels[account.role] ?? account.role}
              </Badge>
            </div>
          </div>
        </div>
      </SettingsSection>
    </form>
  )
}
