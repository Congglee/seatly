import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FileMagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/FileMagnifyingGlass'

interface DashboardEmptyStateProps {
  isDefaultRange: boolean
  onReset: () => void
}

export default function DashboardEmptyState({ isDefaultRange, onReset }: DashboardEmptyStateProps) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-0">
        <Empty className="p-10">
          <EmptyMedia variant="icon">
            <FileMagnifyingGlassIcon weight="duotone" />
          </EmptyMedia>
          <EmptyHeader>
            <EmptyTitle>Chưa có phiên nào đóng trong khoảng ngày đã chọn</EmptyTitle>
            <EmptyDescription>
              Doanh thu thực nhận, đối soát và món được gọi nhiều sẽ xuất hiện sau khi nhân viên xác nhận thanh toán
              hoặc đóng phiên khách bỏ về.
            </EmptyDescription>
          </EmptyHeader>
          {!isDefaultRange ? (
            <EmptyContent>
              <Button type="button" variant="outline" className="h-11" onClick={onReset}>
                Về hôm nay
              </Button>
            </EmptyContent>
          ) : null}
        </Empty>
      </CardContent>
    </Card>
  )
}
