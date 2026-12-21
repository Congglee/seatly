import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FileSearch } from 'lucide-react'

export default function DashboardEmptyState() {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-0">
        <Empty className="p-10">
          <EmptyMedia variant="icon">
            <FileSearch />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>Chưa có phiên nào đóng trong khoảng ngày đã chọn</EmptyTitle>
            <EmptyDescription>
              Doanh thu thực nhận, đối soát và món được gọi nhiều sẽ xuất hiện sau khi nhân viên xác nhận thanh toán
              hoặc đóng phiên khách bỏ về.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CardContent>
    </Card>
  )
}
