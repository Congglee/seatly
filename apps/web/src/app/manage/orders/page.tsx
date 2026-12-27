import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import OrdersView from '@/app/manage/orders/orders-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Đơn hàng', href: '/manage/orders' },
]

export default async function Orders() {
  await requireStaffProfile([StaffRole.OWNER, StaffRole.EMPLOYEE])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Đơn hàng"
      description="Theo dõi đơn đang phục vụ, xử lý yêu cầu từ khách và giao món"
      hasManageFilters={false}
      compactMobile
    >
      <OrdersView />
    </ManageContentLayout>
  )
}
