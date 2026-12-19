import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import type { ReportSummaryType } from '@seatly/shared'
import { Activity, Banknote, ChefHat, ClipboardList } from 'lucide-react'

interface DashboardStatsCardsProps {
  summary: ReportSummaryType
  abandonedSessionCount: number
}

export default function DashboardStatsCards({ summary, abandonedSessionCount }: DashboardStatsCardsProps) {
  const metrics = [
    {
      label: 'Doanh thu thực nhận',
      value: formatCurrency(summary.revenueVnd),
      hint:
        summary.paidSessionCount > 0
          ? `Trung bình ${formatCurrency(summary.averageRevenuePerPaidSessionVnd)} / phiên đã thanh toán`
          : 'Chưa có phiên thanh toán trong kỳ',
      icon: Banknote,
    },
    {
      label: 'Phiên đã đóng',
      value: summary.closedSessionCount.toLocaleString('vi-VN'),
      hint: `${summary.paidSessionCount.toLocaleString('vi-VN')} đã thanh toán · ${abandonedSessionCount.toLocaleString('vi-VN')} bỏ về`,
      icon: ClipboardList,
    },
    {
      label: 'Phiên đang mở',
      value: summary.openSessionCount.toLocaleString('vi-VN'),
      hint: summary.openSessionCount > 0 ? 'Hiện tại' : 'Hiện tại · Không có bàn đang phục vụ',
      icon: Activity,
    },
    {
      label: 'Món chờ bếp',
      value: summary.pendingItemCount.toLocaleString('vi-VN'),
      hint: 'Chưa hoàn tất trong các phiên đang mở',
      icon: ChefHat,
    },
  ]

  return (
    <Card className="overflow-hidden shadow-sm">
      <CardContent className="grid gap-px bg-border p-0 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(({ label, value, hint, icon: Icon }) => (
          <div key={label} className="bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
