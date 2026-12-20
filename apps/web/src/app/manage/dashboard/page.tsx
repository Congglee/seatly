import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import DashboardView from '@/app/manage/dashboard/dashboard-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Tổng quan', href: '/manage/dashboard' },
]

export default async function Dashboard() {
  await requireStaffProfile([StaffRole.OWNER])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Tổng quan"
      description="Doanh thu thực nhận, đối soát thanh toán và hoạt động đang diễn ra trong quán"
      hasManageFilters={false}
    >
      <DashboardView />
    </ManageContentLayout>
  )
}
