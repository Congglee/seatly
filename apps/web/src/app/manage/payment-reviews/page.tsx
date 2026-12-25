import ManageContentLayout from '@/app/manage/_components/layouts/manage-content-layout'
import PaymentReviewsView from '@/app/manage/payment-reviews/payment-reviews-view'
import { StaffRole } from '@/constants/auth'
import { requireStaffProfile } from '@/lib/auth/guards'

const breadcrumbs = [
  { name: 'Trang chủ', href: '/' },
  { name: 'Đối soát giao dịch', href: '/manage/payment-reviews' },
]

export default async function PaymentReviewsPage() {
  await requireStaffProfile([StaffRole.OWNER])

  return (
    <ManageContentLayout
      breadcrumbs={breadcrumbs}
      heading="Đối soát giao dịch"
      description="Theo dõi phải thu, thực nhận, trạng thái QR và xử lý giao dịch ngân hàng bất thường"
      hasManageFilters={false}
    >
      <PaymentReviewsView />
    </ManageContentLayout>
  )
}
