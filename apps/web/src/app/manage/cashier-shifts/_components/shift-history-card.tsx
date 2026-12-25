import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getCashDifferenceBadgeVariant, getCashDifferenceLabel } from '@/lib/utils/cashier-shift'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateKeyLabel, formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import type { CashierShiftHistoryItemType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'

interface ShiftHistoryCardProps {
  shifts: CashierShiftHistoryItemType[]
  isLoading: boolean
  error: unknown | null
  isRefreshing: boolean
  onRefresh: () => void
}

export default function ShiftHistoryCard({ shifts, isLoading, error, isRefreshing, onRefresh }: ShiftHistoryCardProps) {
  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClockCounterClockwiseIcon className="size-4 text-muted-foreground" aria-hidden />
              <CardTitle className="text-lg">Lịch sử ca đã chốt</CardTitle>
            </div>
            <CardDescription>Các ca đã chốt gần nhất. Nhân viên chỉ thấy các ca do mình mở.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 shrink-0"
            disabled={isRefreshing}
            onClick={onRefresh}
          >
            {isRefreshing ? <CircleNotchIcon className="size-4 animate-spin" /> : <ArrowsClockwiseIcon className="size-4" />}
            Làm mới
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Đang tải lịch sử ca...</span>
            <Table aria-hidden="true">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-56">
                    <Skeleton className="h-4 w-16" />
                  </TableHead>
                  <TableHead>
                    <Skeleton className="ml-auto h-4 w-24" />
                  </TableHead>
                  <TableHead className="min-w-56">
                    <Skeleton className="h-4 w-32" />
                  </TableHead>
                  <TableHead className="min-w-64">
                    <Skeleton className="h-4 w-36" />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: 3 }).map((_, index) => (
                  <TableRow key={index} className="hover:bg-transparent">
                    <TableCell className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-3 w-44" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto h-4 w-24" />
                    </TableCell>
                    <TableCell className="space-y-2">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-48" />
                      <Skeleton className="h-3 w-20" />
                    </TableCell>
                    <TableCell className="space-y-2">
                      <Skeleton className="h-6 w-24 rounded-full" />
                      <Skeleton className="h-3 w-52" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertTitle>Không thể tải lịch sử ca</AlertTitle>
            <AlertDescription>{getApiErrorMessage(error)}</AlertDescription>
            <AlertAction>
              <Button type="button" variant="outline" size="sm" className="h-11 px-3" onClick={onRefresh}>
                <ArrowsClockwiseIcon data-icon="inline-start" />
                Thử lại
              </Button>
            </AlertAction>
          </Alert>
        ) : shifts.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClockCounterClockwiseIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có ca thu ngân nào được chốt</EmptyTitle>
              <EmptyDescription>
                Khi ca đang mở được chốt, thông tin doanh thu, tiền mặt kiểm đếm và chênh lệch sẽ được lưu tại đây.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">Ca</TableHead>
                <TableHead className="text-right">Tiền đầu ca</TableHead>
                <TableHead className="min-w-56">Doanh thu trong ca</TableHead>
                <TableHead className="min-w-64">Đối soát tiền mặt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shifts.map((shift) => (
                <TableRow key={shift.id}>
                  <TableCell className="align-top space-y-1">
                    <span className="font-medium">{formatDateTimeToShortLocaleString(shift.openedAt)}</span>
                    <p className="text-xs text-muted-foreground">Mở bởi {shift.openedByName}</p>
                    {shift.closedAt ? (
                      <p className="text-xs text-muted-foreground">
                        Chốt {formatDateTimeToShortLocaleString(shift.closedAt)} bởi {shift.closedByName ?? '—'}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right align-top tabular-nums">
                    {formatCurrency(shift.openingCashVnd)}
                  </TableCell>
                  <TableCell className="align-top space-y-1">
                    <p className="font-semibold tabular-nums">{formatCurrency(shift.totalRevenueVnd)}</p>
                    <p className="text-xs text-muted-foreground">
                      Tiền mặt {formatCurrency(shift.cashRevenueVnd)} · Chuyển khoản{' '}
                      {formatCurrency(shift.transferRevenueVnd)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {shift.paymentCount.toLocaleString('vi-VN')} giao dịch
                    </p>
                    {shift.dailyBreakdown.length > 0 ? (
                      <div className="mt-2 space-y-1.5 rounded-lg border border-border/60 bg-muted/20 p-2.5">
                        <p className="text-xs font-medium text-foreground">Doanh thu theo ngày</p>
                        <ul
                          className="space-y-1.5"
                          aria-label={`Doanh thu theo ngày của ca mở lúc ${formatDateTimeToShortLocaleString(shift.openedAt)}`}
                        >
                          {shift.dailyBreakdown.map((day) => (
                            <li key={day.date} className="space-y-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                                <span className="font-medium text-foreground">{formatDateKeyLabel(day.date)}</span>
                                <span className="font-semibold text-foreground tabular-nums">
                                  {formatCurrency(day.totalRevenueVnd)}
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed text-muted-foreground tabular-nums">
                                Tiền mặt {formatCurrency(day.cashRevenueVnd)} · Chuyển khoản{' '}
                                {formatCurrency(day.transferRevenueVnd)} · {day.paymentCount.toLocaleString('vi-VN')}{' '}
                                giao dịch
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </TableCell>
                  <TableCell className="align-top space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={getCashDifferenceBadgeVariant(shift.cashDifferenceVnd)}>
                        {getCashDifferenceLabel(shift.cashDifferenceVnd)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Dự kiến {formatCurrency(shift.expectedCashVnd)} · Kiểm đếm{' '}
                      {formatCurrency(shift.countedCashVnd ?? 0)}
                    </p>
                    {shift.differenceReason ? (
                      <p className="text-xs leading-relaxed text-muted-foreground">Lý do: {shift.differenceReason}</p>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
