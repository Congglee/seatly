import KitchenView from '@/app/manage/kitchen/kitchen-view'
import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Bếp', href: '/manage/kitchen' },
]

export default async function Kitchen() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.KITCHEN])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Bếp"
      description="Hàng đợi chế biến theo hạn hoàn thành"
      hasManageFilters={false}
    >
      <KitchenView />
    </ManageContentLayout>
  )
}
