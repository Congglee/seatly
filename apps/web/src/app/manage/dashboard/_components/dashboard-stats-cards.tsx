import { Card, CardContent, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import type { ReportSummaryType } from '@seatly/shared'

interface DashboardStatsCardsProps {
  summary: ReportSummaryType
  abandonedSessionCount: number
}

export default function DashboardStatsCards({ summary, abandonedSessionCount }: DashboardStatsCardsProps) {
  const revenueHint =
    summary.paidSessionCount > 0
      ? `Từ ${summary.paidSessionCount.toLocaleString('vi-VN')} lượt thanh toán (nhóm) · trung bình ${formatCurrency(summary.averageRevenuePerPaidSessionVnd)}/lượt`
      : 'Chưa có lượt thanh toán trong kỳ'

  return (
    <div className="grid gap-4 lg:grid-cols-5 xl:grid-cols-12">
      <Card className="shadow-sm lg:col-span-3 xl:col-span-8">
        <CardContent className="flex h-full flex-col justify-between gap-5 p-5 sm:p-6">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Doanh thu thực nhận</p>
            <p className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
              {formatCurrency(summary.revenueVnd)}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">{revenueHint}</p>
          </div>
          <div className="space-y-2 border-t border-border/70 pt-4">
            <dl className="grid grid-cols-3 gap-3 sm:gap-6">
              <div className="min-w-0 space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">Phiên đã đóng</dt>
                <dd className="text-xl font-semibold tabular-nums sm:text-2xl">
                  {summary.closedSessionCount.toLocaleString('vi-VN')}
                </dd>
              </div>
              <div className="min-w-0 space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">Lượt thanh toán</dt>
                <dd className="text-xl font-semibold tabular-nums sm:text-2xl">
                  {summary.paidSessionCount.toLocaleString('vi-VN')}
                </dd>
              </div>
              <div className="min-w-0 space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">Nhóm bỏ về chưa thu</dt>
                <dd className="text-xl font-semibold tabular-nums sm:text-2xl">
                  {abandonedSessionCount.toLocaleString('vi-VN')}
                </dd>
              </div>
            </dl>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Doanh thu chỉ tính khoản đã xác nhận thanh toán. Lượt thanh toán tính theo nhóm, không phải số phiên bàn.
              Nhóm bỏ về chưa thu được báo riêng theo nhóm.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm lg:col-span-2 xl:col-span-4">
        <CardContent className="flex h-full flex-col gap-4 p-5 sm:p-6">
          <div className="space-y-1">
            <CardTitle className="text-base">Đang diễn ra</CardTitle>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tại thời điểm xem, không phụ thuộc kỳ báo cáo.
            </p>
          </div>
          <dl className="flex flex-1 flex-col justify-center divide-y divide-border/70">
            <div className="flex items-center justify-between gap-3 py-3.5 first:pt-0">
              <dt className="min-w-0">
                <span className="block text-sm font-medium">Bàn đang phục vụ</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">Phiên đang mở</span>
              </dt>
              <dd className="shrink-0 text-3xl font-semibold tracking-tight tabular-nums">
                {summary.openSessionCount.toLocaleString('vi-VN')}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-3.5 last:pb-0">
              <dt className="min-w-0">
                <span className="block text-sm font-medium">Món bếp đang xử lý</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  Chờ nhận, đã nhận hoặc đang làm
                </span>
              </dt>
              <dd className="shrink-0 text-3xl font-semibold tracking-tight tabular-nums">
                {summary.pendingItemCount.toLocaleString('vi-VN')}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  )
}
