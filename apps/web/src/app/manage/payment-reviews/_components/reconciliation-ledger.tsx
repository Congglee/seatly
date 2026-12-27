import ReconciliationLedgerItem from '@/app/manage/payment-reviews/_components/reconciliation-ledger-item'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { reconciliationLedgerKindLabels, reconciliationLedgerStatusLabels } from '@/lib/utils/reconciliation'
import { useReconciliationLedgerQuery } from '@/queries/use-reconciliation'
import {
  reconciliationLedgerKindFilterValues,
  reconciliationLedgerStatusFilterValues,
  type ReconciliationLedgerKindFilter,
  type ReconciliationLedgerStatusFilter,
} from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

interface ReconciliationLedgerProps {
  from: string
  to: string
  isDefaultRange: boolean
  onResetDate: () => void
  onOpenReview?: (reviewId: string) => void
}

export default function ReconciliationLedger({
  from,
  to,
  isDefaultRange,
  onResetDate,
  onOpenReview,
}: ReconciliationLedgerProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const kindParam = searchParams.get('kind')
  const statusParam = searchParams.get('status')
  const kind: ReconciliationLedgerKindFilter = reconciliationLedgerKindFilterValues.includes(
    kindParam as ReconciliationLedgerKindFilter,
  )
    ? (kindParam as ReconciliationLedgerKindFilter)
    : 'ALL'
  const status: ReconciliationLedgerStatusFilter = reconciliationLedgerStatusFilterValues.includes(
    statusParam as ReconciliationLedgerStatusFilter,
  )
    ? (statusParam as ReconciliationLedgerStatusFilter)
    : 'ALL'
  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '' || value === 'ALL') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchTerm(searchInput.trim())
    }, 300)

    return () => window.clearTimeout(timeout)
  }, [searchInput])

  const query = useReconciliationLedgerQuery({
    from,
    to,
    kind,
    status,
    ...(searchTerm ? { q: searchTerm } : {}),
    limit: 20,
  })
  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data?.pages])
  const hasActiveFilters = kind !== 'ALL' || status !== 'ALL' || searchInput.trim().length > 0
  const isFiltering = query.isFetching && !query.isLoading

  const resetFilters = () => {
    setSearchInput('')
    setSearchTerm('')
    updateQuery({ kind: null, status: null })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_190px_220px_auto] md:items-end">
          <div className="space-y-1.5">
            <label htmlFor="reconciliation-search" className="text-xs font-medium text-muted-foreground">
              Tìm kiếm
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reconciliation-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Mã QR/hóa đơn, tên bàn, nhóm, khách, mã giao dịch..."
                className="h-11 pl-9"
                maxLength={100}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reconciliation-kind" className="text-xs font-medium text-muted-foreground">
              Loại giao dịch
            </label>
            <Select
              value={kind}
              onValueChange={(value) => updateQuery({ kind: value as ReconciliationLedgerKindFilter })}
            >
              <SelectTrigger id="reconciliation-kind" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả loại</SelectItem>
                {reconciliationLedgerKindFilterValues
                  .filter((value) => value !== 'ALL')
                  .map((value) => (
                    <SelectItem key={value} value={value}>
                      {reconciliationLedgerKindLabels[value]}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reconciliation-status" className="text-xs font-medium text-muted-foreground">
              Trạng thái
            </label>
            <Select
              value={status}
              onValueChange={(value) => updateQuery({ status: value as ReconciliationLedgerStatusFilter })}
            >
              <SelectTrigger id="reconciliation-status" className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                {reconciliationLedgerStatusFilterValues
                  .filter((value) => value !== 'ALL')
                  .map((value) => (
                    <SelectItem key={value} value={value}>
                      {reconciliationLedgerStatusLabels[value]}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" className="h-11" disabled={!hasActiveFilters} onClick={resetFilters}>
            <XIcon className="size-4" />
            Xóa lọc
          </Button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Sổ gồm khoản thanh toán đã xác nhận, giao dịch ngân hàng và QR thanh toán; sắp theo thời gian ghi nhận gần
          nhất. QR chuyển sang “Hết hiệu lực” khi hóa đơn thay đổi hoặc nhóm/phiên đóng, chưa tự hết hạn theo thời gian.
        </p>
      </div>

      {query.isLoading ? (
        <div className="space-y-2" aria-hidden="true">
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
      ) : query.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon />
          <AlertTitle>Không thể tải sổ giao dịch</AlertTitle>
          <AlertDescription>{getApiErrorMessage(query.error)}</AlertDescription>
          <AlertAction>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 px-3"
              onClick={() => void query.refetch()}
            >
              <ArrowsClockwiseIcon data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/10 px-6 py-12 text-center">
          <MagnifyingGlassIcon className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">
            {hasActiveFilters ? 'Không có giao dịch phù hợp bộ lọc' : 'Chưa có giao dịch trong kỳ này'}
          </p>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            {hasActiveFilters
              ? 'Thử đổi trạng thái, loại giao dịch hoặc từ khóa tìm kiếm.'
              : 'Chọn khoảng ngày khác hoặc chờ giao dịch mới; sổ sẽ tự cập nhật khi có thay đổi từ hệ thống.'}
          </p>
          {hasActiveFilters ? (
            <Button type="button" variant="outline" className="mt-2 h-11" onClick={resetFilters}>
              Xóa bộ lọc
            </Button>
          ) : !isDefaultRange ? (
            <Button type="button" variant="outline" className="mt-2 h-11" onClick={onResetDate}>
              Về hôm nay
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Hiển thị {items.length.toLocaleString('vi-VN')} giao dịch
              {query.hasNextPage ? ' (còn nữa)' : ''}
            </span>
            {isFiltering ? (
              <span className="flex items-center gap-1.5">
                <CircleNotchIcon className="size-3.5 animate-spin" aria-hidden="true" />
                Đang cập nhật…
              </span>
            ) : null}
          </div>
          <div className="divide-y divide-border/60 overflow-hidden rounded-lg border bg-card shadow-sm">
            {items.map((item) => (
              <ReconciliationLedgerItem
                key={`${item.kind}:${item.id}`}
                item={item}
                onOpenReview={item.status === 'REVIEW' ? () => onOpenReview?.(item.id) : undefined}
              />
            ))}
          </div>
          {query.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? (
                  <CircleNotchIcon className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowsClockwiseIcon className="size-4" aria-hidden="true" />
                )}
                Tải thêm giao dịch
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
