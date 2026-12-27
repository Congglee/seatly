import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils/currency'
import type { ReportReconciliationRowType, ReportReconciliationStatusType } from '@seatly/shared'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import Link from 'next/link'

interface ReconciliationBreakdownProps {
  rows: ReportReconciliationRowType[]
  from: string
  to: string
}

const RECONCILIATION_COPY: Record<
  ReportReconciliationStatusType,
  { label: string; amountLabel: string; describe: (row: ReportReconciliationRowType) => string }
> = {
  EXACT: {
    label: 'Thu đủ',
    amountLabel: 'Đã thu',
    describe: (row) => `Khớp hóa đơn ${formatCurrency(row.amountDueVnd)}`,
  },
  UNDERPAID: {
    label: 'Thu thiếu',
    amountLabel: 'Thiếu',
    describe: (row) => `Đã thu ${formatCurrency(row.amountReceivedVnd)} / phải thu ${formatCurrency(row.amountDueVnd)}`,
  },
  OVERPAID: {
    label: 'Thu thừa',
    amountLabel: 'Thừa',
    describe: (row) => `Đã thu ${formatCurrency(row.amountReceivedVnd)} / phải thu ${formatCurrency(row.amountDueVnd)}`,
  },
  ABANDONED_UNPAID: {
    label: 'Bỏ về chưa thu',
    amountLabel: 'Chưa thu',
    describe: (row) =>
      row.amountDueVnd > 0
        ? `Không tính doanh thu · Giá trị hóa đơn ${formatCurrency(row.amountDueVnd)}`
        : 'Không tính doanh thu · Không có món tính tiền',
  },
}

const STATUS_TONE: Record<ReportReconciliationStatusType, string> = {
  EXACT: 'text-foreground',
  UNDERPAID: 'text-destructive',
  OVERPAID: 'text-primary-ink',
  ABANDONED_UNPAID: 'text-destructive',
}

const getAmountVnd = (row: ReportReconciliationRowType) => {
  if (row.status === 'UNDERPAID') return row.amountDueVnd - row.amountReceivedVnd
  if (row.status === 'OVERPAID') return row.amountReceivedVnd - row.amountDueVnd
  if (row.status === 'ABANDONED_UNPAID') return row.amountDueVnd
  return row.amountReceivedVnd
}

export default function ReconciliationBreakdown({ rows, from, to }: ReconciliationBreakdownProps) {
  const ledgerHref = `/manage/payment-reviews?tab=ledger&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-lg">Đối soát thanh toán</CardTitle>
          <CardDescription>Các lượt thanh toán và nhóm bỏ về trong kỳ · giờ Việt Nam (UTC+7)</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="h-11 w-fit shrink-0 gap-1.5 px-3 text-primary-ink">
          <Link href={ledgerHref}>
            Xem đối soát
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
          {rows.map((row) => {
            const copy = RECONCILIATION_COPY[row.status]
            const hasSessions = row.sessionCount > 0

            return (
              <div key={row.status} className="min-w-0 space-y-1.5">
                <dt className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <span className="text-sm font-medium text-foreground">{copy.label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {row.sessionCount.toLocaleString('vi-VN')} {row.status === 'ABANDONED_UNPAID' ? 'nhóm' : 'lượt'}
                  </span>
                </dt>
                <dd
                  className={
                    hasSessions
                      ? `text-2xl font-semibold tracking-tight tabular-nums ${STATUS_TONE[row.status]}`
                      : 'text-2xl font-semibold tracking-tight text-muted-foreground tabular-nums'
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
