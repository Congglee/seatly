import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { UtensilsCrossed } from 'lucide-react'

export default function MenuEmptyState() {
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-12 rounded-xl">
          <UtensilsCrossed />
        </EmptyMedia>
        <EmptyTitle>Chưa có món khả dụng</EmptyTitle>
        <EmptyDescription>
          Thực đơn đang được cập nhật. Vui lòng quay lại sau ít phút hoặc nhờ nhân viên hỗ trợ.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
