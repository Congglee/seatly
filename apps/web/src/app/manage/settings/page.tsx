import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import SettingsView from '@/app/manage/settings/settings-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Cài đặt', href: '/manage/settings' },
]

export default async function Settings() {
  const profile = await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Cài đặt"
      description={
        profile.role === StaffRole.OWNER
          ? 'Quản lý hồ sơ, thông tin nhận tiền và kiểm tra lịch sử thay đổi.'
          : 'Quản lý hồ sơ, xem hướng dẫn bảo mật và tùy chỉnh giao diện.'
      }
      hasManageFilters={false}
    >
      <SettingsView />
    </ManageContentLayout>
  )
}
