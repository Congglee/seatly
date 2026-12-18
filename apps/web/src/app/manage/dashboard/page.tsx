import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import DashboardView from '@/app/manage/dashboard/dashboard-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Tổng quan', href: '/manage/dashboard' },
]

export default async function Dashboard() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Tổng quan"
      description="Theo dõi doanh thu, đơn đã thanh toán, bàn đang hoạt động và hiệu suất món ăn"
      hasManageFilters={false}
    >
      <DashboardView />
    </ManageContentLayout>
  )
}
