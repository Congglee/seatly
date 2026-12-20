import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import CashierShiftsView from '@/app/manage/cashier-shifts/cashier-shifts-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Ca thu ngân', href: '/manage/cashier-shifts' },
]

export default async function CashierShifts() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Ca thu ngân"
      description="Mở ca, theo dõi doanh thu trong ca và chốt ca cuối ngày"
      hasManageFilters={false}
    >
      <CashierShiftsView />
    </ManageContentLayout>
  )
}
