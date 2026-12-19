import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import type { ReportReconciliationRowType, ReportReconciliationStatusType } from '@seatly/shared'

interface ReconciliationBreakdownProps {
  rows: ReportReconciliationRowType[]
}

const RECONCILIATION_COPY: Record<
  ReportReconciliationStatusType,
  { label: string; amountLabel: string; describe: (row: ReportReconciliationRowType) => string }
> = {
  EXACT: {
    label: 'Thu đủ',
    amountLabel: 'Đã thu',
    describe: (row) => `Khớp bill ${formatCurrency(row.amountDueVnd)}`,
  },
  UNDERPAID: {
    label: 'Thu thiếu',
    amountLabel: 'Thiếu',
    describe: (row) => `Đã thu ${formatCurrency(row.amountReceivedVnd)} / ${formatCurrency(row.amountDueVnd)}`,
  },
  OVERPAID: {
    label: 'Thu thừa',
    amountLabel: 'Thừa',
    describe: (row) => `Đã thu ${formatCurrency(row.amountReceivedVnd)} / ${formatCurrency(row.amountDueVnd)}`,
  },
  ABANDONED_UNPAID: {
    label: 'Bỏ về chưa thu',
    amountLabel: 'Chưa thu',
    describe: (row) =>
      row.amountDueVnd > 0 ? `Giá trị bill ${formatCurrency(row.amountDueVnd)}` : 'Không có món tính tiền',
  },
}

const getAmountVnd = (row: ReportReconciliationRowType) => {
  if (row.status === 'UNDERPAID') return row.amountDueVnd - row.amountReceivedVnd
  if (row.status === 'OVERPAID') return row.amountReceivedVnd - row.amountDueVnd
  if (row.status === 'ABANDONED_UNPAID') return row.amountDueVnd
  return row.amountReceivedVnd
}

export default function ReconciliationBreakdown({ rows }: ReconciliationBreakdownProps) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-lg">Đối soát thanh toán</CardTitle>
        <CardDescription>Tách kết quả thu tiền trong kỳ; ngày tính theo giờ Việt Nam (UTC+7).</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map((row) => {
            const copy = RECONCILIATION_COPY[row.status]
            const hasSessions = row.sessionCount > 0

            return (
              <div key={row.status} className="min-w-0 space-y-1.5">
                <dt className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium text-foreground">{copy.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {row.sessionCount.toLocaleString('vi-VN')} phiên
                  </span>
                </dt>
                <dd
                  className={
                    hasSessions
                      ? 'text-xl font-semibold tracking-tight tabular-nums'
                      : 'text-xl font-semibold tracking-tight text-muted-foreground tabular-nums'
                  }
                >
                  <span className="sr-only">{copy.amountLabel}: </span>
                  {formatCurrency(getAmountVnd(row))}
                </dd>
                <dd className="text-xs leading-relaxed text-muted-foreground">{copy.describe(row)}</dd>
              </div>
            )
          })}
        </dl>
      </CardContent>
    </Card>
  )
}
