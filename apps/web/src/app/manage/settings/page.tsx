import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import SettingsView from '@/app/manage/settings/settings-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Cài đặt', href: '/manage/settings' },
]

export default async function Settings() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Cài đặt"
      description="Quản lý hồ sơ, bảo mật, thanh toán và tùy chọn không gian làm việc"
      hasManageFilters={false}
    >
      <SettingsView />
    </ManageContentLayout>
  )
}
