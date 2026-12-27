'use client'

import PaymentReviewList from '@/app/manage/payment-reviews/_components/payment-review-list'
import ReconciliationFilters from '@/app/manage/payment-reviews/_components/reconciliation-filters'
import ReconciliationLedger from '@/app/manage/payment-reviews/_components/reconciliation-ledger'
import ReconciliationSummary from '@/app/manage/payment-reviews/_components/reconciliation-summary'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getDefaultHcmDateRange, toDateKey } from '@/lib/utils/date'
import { paymentReviewQueryKeys } from '@/queries/use-payment-reviews'
import { reconciliationQueryKeys, useReconciliationSummaryQuery } from '@/queries/use-reconciliation'
import { useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import { toast } from 'sonner'

type ReconciliationTab = 'reviews' | 'ledger'

const isDateKey = (value: string | null): value is string => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
}

const parseDateKey = (value: string, endOfDay: boolean) => {
  const [year, month, day] = value.split('-').map(Number)
  return endOfDay ? new Date(year, month - 1, day, 23, 59, 59, 999) : new Date(year, month - 1, day)
}

const isUuid = (value: string | null): value is string =>
  Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))

export default function PaymentReviewsView() {
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const activeTab: ReconciliationTab = searchParams.get('tab') === 'ledger' ? 'ledger' : 'reviews'
  const reviewParam = searchParams.get('review')
  const focusReviewId = isUuid(reviewParam) ? reviewParam : null
  const defaultRange = getDefaultHcmDateRange()
  const defaultFromKey = toDateKey(defaultRange.fromDate)
  const defaultToKey = toDateKey(defaultRange.toDate)
  const fromParam = searchParams.get('from')
  const toParam = searchParams.get('to')
  const validRange =
    isDateKey(fromParam) && isDateKey(toParam) && fromParam <= toParam ? { from: fromParam, to: toParam } : null
  const from = validRange?.from ?? defaultFromKey
  const to = validRange?.to ?? defaultToKey
  const fromDate = useMemo(() => parseDateKey(from, false), [from])
  const toDate = useMemo(() => parseDateKey(to, true), [to])
  const isDefaultRange = from === defaultFromKey && to === defaultToKey

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())

    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  const summaryQuery = useReconciliationSummaryQuery({ from, to })

  useOrderRealtime({
    mode: 'staff',
    onEvent: (event) => {
      if (
        event.type === 'payment.review.changed' ||
        event.type === 'payment.settlement.changed' ||
        event.type === 'payment.confirmed' ||
        event.type === 'payment.qr.changed' ||
        event.type === 'session.closed' ||
        event.type === 'bill_tab.updated'
      ) {
        void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
        void queryClient.invalidateQueries({ queryKey: reconciliationQueryKeys.root })
      }

      if (event.type === 'payment.review.changed') {
        toast.info('Có giao dịch thanh toán cần chủ quán kiểm tra')
      }
    },
    onConnect: () => {
      void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
      void queryClient.invalidateQueries({ queryKey: reconciliationQueryKeys.root })
    },
    onTerminalTokenError: (error) => {
      toast.error(getApiErrorMessage(error))
    },
  })

  const handleResetDateRange = () => {
    updateQuery({ from: null, to: null })
  }

  const handleDateRangeChange = ({ from: nextFrom, to: nextTo }: { from: Date; to: Date }) => {
    updateQuery({ from: toDateKey(nextFrom), to: toDateKey(nextTo) })
  }

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
    void queryClient.invalidateQueries({ queryKey: reconciliationQueryKeys.root })
  }

  const handleTabChange = (value: string) => {
    const nextTab: ReconciliationTab = value === 'ledger' ? 'ledger' : 'reviews'
    updateQuery({
      tab: nextTab === 'ledger' ? 'ledger' : null,
      ...(nextTab === 'reviews' ? {} : { review: null }),
    })
  }

  const handleOpenReview = (reviewId: string) => {
    updateQuery({ tab: null, review: reviewId })
  }

  const reviewTabLabel = summaryQuery.data
    ? `Cần xử lý (${summaryQuery.data.pending.reviewCount.toLocaleString('vi-VN')})`
    : 'Cần xử lý'

  return (
    <div className="mt-4">
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList className="flex h-auto max-w-full items-center justify-start overflow-x-auto md:inline-flex">
          <TabsTrigger className="min-h-11 shrink-0 whitespace-nowrap" value="reviews">
            {reviewTabLabel}
          </TabsTrigger>
          <TabsTrigger className="min-h-11 shrink-0 whitespace-nowrap" value="ledger">
            Sổ giao dịch
          </TabsTrigger>
        </TabsList>
        <TabsContent value="reviews" className="pt-2">
          <PaymentReviewList focusReviewId={focusReviewId} />
        </TabsContent>
        <TabsContent value="ledger" className="space-y-4 pt-2">
          <ReconciliationFilters
            fromDate={fromDate}
            toDate={toDate}
            isRefreshing={summaryQuery.isFetching}
            onDateRangeChange={handleDateRangeChange}
            onReset={handleResetDateRange}
            onRefresh={handleRefresh}
          />
          <ReconciliationSummary
            summary={summaryQuery.data}
            isLoading={summaryQuery.isLoading}
            error={summaryQuery.isError ? summaryQuery.error : null}
            onRetry={() => void summaryQuery.refetch()}
          />
          <ReconciliationLedger
            from={from}
            to={to}
            isDefaultRange={isDefaultRange}
            onResetDate={handleResetDateRange}
            onOpenReview={handleOpenReview}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
