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
import { AlertCircle, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

interface ReconciliationLedgerProps {
  from: string
  to: string
  onOpenReview?: () => void
}

export default function ReconciliationLedger({ from, to, onOpenReview }: ReconciliationLedgerProps) {
  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [kind, setKind] = useState<ReconciliationLedgerKindFilter>('ALL')
  const [status, setStatus] = useState<ReconciliationLedgerStatusFilter>('ALL')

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
    setKind('ALL')
    setStatus('ALL')
    setSearchInput('')
    setSearchTerm('')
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
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reconciliation-search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Mã QR/hóa đơn, tên bàn, khách, mã giao dịch..."
                className="pl-9"
                maxLength={100}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reconciliation-kind" className="text-xs font-medium text-muted-foreground">
              Loại giao dịch
            </label>
            <Select value={kind} onValueChange={(value) => setKind(value as ReconciliationLedgerKindFilter)}>
              <SelectTrigger id="reconciliation-kind">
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
            <Select value={status} onValueChange={(value) => setStatus(value as ReconciliationLedgerStatusFilter)}>
              <SelectTrigger id="reconciliation-status">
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
          <Button type="button" variant="outline" disabled={!hasActiveFilters} onClick={resetFilters}>
            <X className="size-4" />
            Xóa lọc
          </Button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Sổ gồm khoản thu đã xác nhận, giao dịch ngân hàng và QR thanh toán; sắp theo thời gian ghi nhận gần nhất. QR
          chuyển sang “Hết hiệu lực” khi hóa đơn thay đổi hoặc phiên đóng, chưa tự hết hạn theo thời gian.
        </p>
      </div>

      {query.isLoading ? (
        <div className="space-y-4" aria-hidden="true">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Không thể tải sổ giao dịch</AlertTitle>
          <AlertDescription>{getApiErrorMessage(query.error)}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
              <RefreshCw data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/10 px-6 py-12 text-center">
          <Search className="size-6 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">Không có giao dịch phù hợp</p>
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            Thử đổi khoảng ngày, trạng thái hoặc từ khóa tìm kiếm. Giao dịch mới sẽ tự cập nhật khi có thay đổi từ hệ
            thống.
          </p>
          {hasActiveFilters ? (
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={resetFilters}>
              Xóa bộ lọc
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
                <Loader2 className="size-3.5 animate-spin" />
                Đang cập nhật…
              </span>
            ) : null}
          </div>
          <div className="space-y-4">
            {items.map((item) => (
              <ReconciliationLedgerItem
                key={`${item.kind}:${item.id}`}
                item={item}
                onOpenReview={item.status === 'REVIEW' ? onOpenReview : undefined}
              />
            ))}
          </div>
          {query.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                disabled={query.isFetchingNextPage}
                onClick={() => void query.fetchNextPage()}
              >
                {query.isFetchingNextPage ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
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
