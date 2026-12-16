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
      description="Hàng đợi chế biến của bếp"
      hasManageFilters={false}
    >
      <div className="mt-6 rounded-lg border border-border/60 bg-card p-6 text-sm leading-relaxed text-muted-foreground">
        Màn hình hàng đợi bếp sẽ được triển khai ở phase M3. Hiện tại khu vực này chỉ xác nhận đăng nhập và phân quyền
        cho vai trò Bếp.
      </div>
    </ManageContentLayout>
  )
}
