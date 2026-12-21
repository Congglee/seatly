import SettingsSection from '@/app/manage/settings/_components/settings-section'
import { Button } from '@/components/ui/button'
import { StaffRole } from '@/constants/auth'
import { useAuth } from '@/providers/auth-provider'
import { UserCog } from 'lucide-react'
import Link from 'next/link'

export default function ProfileSection() {
  const { profile } = useAuth()
  const isOwner = profile.role === StaffRole.OWNER

  return (
    <SettingsSection title="Hồ sơ" description="Bạn chỉ có thể xem thông tin tại đây." icon={UserCog}>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-muted-foreground">Quán</dt>
          <dd className="mt-1 font-medium wrap-anywhere">{profile.restaurantName}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">Email đăng nhập</dt>
          <dd className="mt-1 font-medium wrap-anywhere">{profile.email}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {isOwner
            ? 'Để đổi tên hiển thị, chọn “Chỉnh sửa tài khoản” bên cạnh tên của bạn.'
            : 'Nếu cần đổi tên hiển thị, hãy liên hệ chủ quán.'}
        </p>
        {isOwner && (
          <Button asChild variant="outline">
            <Link href="/manage/accounts">Quản lý tài khoản</Link>
          </Button>
        )}
      </div>
    </SettingsSection>
  )
}
