import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import AccountsView from '@/app/manage/accounts/accounts-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Tài khoản', href: '/manage/accounts' },
]

export default async function Accounts() {
  await requireStaffProfile([StaffRole.OWNER])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Tài khoản"
      description="Quản lý tài khoản nhân viên và quyền truy cập"
      hasManageFilters={false}
    >
      <AccountsView />
    </ManageContentLayout>
  )
}
