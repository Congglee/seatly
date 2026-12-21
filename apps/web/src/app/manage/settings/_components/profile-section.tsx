import SettingsSection from '@/app/manage/settings/_components/settings-section'
import AccountAvatarUpload from '@/components/account-avatar-upload'
import SubmitButton from '@/components/submit-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { STAFF_ROLE_LABELS, StaffRole } from '@/constants/auth'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useUpdateMeMutation } from '@/queries/use-auth'
import { Lock, ShieldCheck, UserCog } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { FormEvent } from 'react'
import { useState } from 'react'
import { toast } from 'sonner'

export default function ProfileSection() {
  const router = useRouter()
  const { profile } = useAuth()
  const updateMeMutation = useUpdateMeMutation()
  const [name, setName] = useState(profile.displayName)
  const [avatar, setAvatar] = useState<string | undefined>(profile.avatarUrl ?? undefined)
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [avatarKey, setAvatarKey] = useState(0)
  const [isAvatarUploading, setIsAvatarUploading] = useState(false)

  const isOwner = profile.role === StaffRole.OWNER
  const originalAvatar = profile.avatarUrl ?? undefined
  const isBusy = updateMeMutation.isPending || isAvatarUploading

  const handleResetProfileForm = () => {
    setName(profile.displayName)
    setAvatar(originalAvatar)
    setNameError(null)
    setFormError(null)
    setAvatarKey((current) => current + 1)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isBusy) return

    const trimmedName = name.trim()

    if (trimmedName.length < 2) {
      setNameError('Tên hiển thị phải có ít nhất 2 ký tự')
      return
    }

    setNameError(null)
    setFormError(null)

    try {
      await updateMeMutation.mutateAsync({
        displayName: trimmedName,
        avatarUrl: avatar ?? null,
      })
      toast.success('Cập nhật hồ sơ thành công')
      router.refresh()
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
    }
  }

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(event)}>
      <SettingsSection
        title="Hồ sơ"
        description="Cập nhật cách tài khoản của bạn hiển thị trong hệ thống."
        icon={UserCog}
        footer={
          <>
            <Button
              type="button"
              variant="ghost"
              className="w-full sm:w-auto"
              disabled={isBusy}
              onClick={handleResetProfileForm}
            >
              Đặt lại
            </Button>
            <SubmitButton
              className="w-full sm:w-auto"
              isLoading={updateMeMutation.isPending}
              disabled={isAvatarUploading}
            >
              Lưu thay đổi
            </SubmitButton>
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
              disabled={updateMeMutation.isPending}
              onUploadingChange={setIsAvatarUploading}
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
              {nameError ? <p className="text-sm text-destructive">{nameError}</p> : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="settings-email">Địa chỉ email</Label>
              <div className="relative">
                <Input
                  id="settings-email"
                  type="email"
                  value={profile.email}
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
                <p className="text-sm font-medium">Vai trò truy cập</p>
              </div>
              <Badge variant={isOwner ? 'default' : 'secondary'} className="w-fit">
                {STAFF_ROLE_LABELS[profile.role]}
              </Badge>
            </div>

            {formError ? (
              <p className="text-sm font-medium text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
          </div>
        </div>
      </SettingsSection>
    </form>
  )
}
