import { Badge } from '@/components/ui/badge'
import type { BillTabSummaryType } from '@seatly/shared'

interface TabStatusBadgeProps {
  tab: Pick<BillTabSummaryType, 'settlementStatus' | 'orderingPaused'>
}

export default function TabStatusBadge({ tab }: TabStatusBadgeProps) {
  if (tab.settlementStatus === 'WAITING_SERVICE') {
    return <Badge variant="success">Chờ giao đủ món</Badge>
  }

  if (tab.settlementStatus === 'REVIEW') {
    return <Badge variant="danger">Cần chủ quán đối soát</Badge>
  }

  if (tab.orderingPaused) {
    return <Badge variant="warning">Tạm khóa gọi thêm</Badge>
  }

  return null
}
