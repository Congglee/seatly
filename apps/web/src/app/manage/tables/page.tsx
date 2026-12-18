import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import TablesView from '@/app/manage/tables/tables-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Bàn', href: '/manage/tables' },
]

export default async function Tables() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Bàn"
      description="Quản lý bàn và mã QR gọi món"
      hasManageFilters={false}
    >
      <TablesView />
    </ManageContentLayout>
  )
}
