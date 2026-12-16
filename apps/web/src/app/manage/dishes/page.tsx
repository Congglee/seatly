import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import DishesView from '@/app/manage/dishes/dishes-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Món ăn', href: '/manage/dishes' },
]

export default async function Dishes() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Món ăn"
      description="Quản lý các món trong thực đơn"
      hasManageFilters={false}
    >
      <DishesView />
    </ManageContentLayout>
  )
}
