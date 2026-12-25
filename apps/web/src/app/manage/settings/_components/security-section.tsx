import SettingsSection from '@/app/manage/settings/_components/settings-section'
import { Button } from '@/components/ui/button'
import { StaffRole } from '@/constants/auth'
import { useAuth } from '@/providers/auth-provider'
import { KeyIcon } from '@phosphor-icons/react/dist/csr/Key'
import Link from 'next/link'

export default function SecuritySection() {
  const { profile } = useAuth()
  const isOwner = profile.role === StaffRole.OWNER

  return (
    <SettingsSection
      title="Mật khẩu & bảo mật"
      description="Bạn chưa thể đổi mật khẩu trực tiếp tại đây."
      icon={KeyIcon}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-prose text-sm leading-relaxed">
          {isOwner
            ? 'Chọn “Chỉnh sửa tài khoản” bên cạnh tên của bạn để đặt mật khẩu mới.'
            : 'Hãy liên hệ chủ quán để đặt lại mật khẩu. Bạn không cần cung cấp mật khẩu hiện tại.'}
        </p>
        {isOwner && (
          <Button asChild>
            <Link href="/manage/accounts">Quản lý tài khoản</Link>
          </Button>
        )}
      </div>
    </SettingsSection>
  )
}
