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
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

type ReconciliationTab = 'reviews' | 'ledger'

export default function PaymentReviewsView() {
  const queryClient = useQueryClient()
  const [fromDate, setFromDate] = useState(() => getDefaultHcmDateRange().fromDate)
  const [toDate, setToDate] = useState(() => getDefaultHcmDateRange().toDate)
  const [activeTab, setActiveTab] = useState<ReconciliationTab>('reviews')

  const from = useMemo(() => toDateKey(fromDate), [fromDate])
  const to = useMemo(() => toDateKey(toDate), [toDate])
  const summaryQuery = useReconciliationSummaryQuery({ from, to })

  useOrderRealtime({
    mode: 'staff',
    onEvent: (event) => {
      if (
        event.type === 'payment.review.changed' ||
        event.type === 'payment.settlement.changed' ||
        event.type === 'payment.confirmed' ||
        event.type === 'payment.qr.changed' ||
        event.type === 'session.closed'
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
    const nextRange = getDefaultHcmDateRange()
    setFromDate(nextRange.fromDate)
    setToDate(nextRange.toDate)
  }

  const handleDateRangeChange = ({ from: nextFrom, to: nextTo }: { from: Date; to: Date }) => {
    setFromDate(nextFrom)
    setToDate(nextTo)
  }

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
    void queryClient.invalidateQueries({ queryKey: reconciliationQueryKeys.root })
  }

  const reviewTabLabel = summaryQuery.data
    ? `Cần xử lý (${summaryQuery.data.pending.reviewCount.toLocaleString('vi-VN')})`
    : 'Cần xử lý'

  return (
    <div className="mt-4">
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as ReconciliationTab)}>
        <TabsList className="h-auto max-w-full" aria-label="Đối soát giao dịch">
          <TabsTrigger className="min-h-11 whitespace-normal" value="reviews">
            {reviewTabLabel}
          </TabsTrigger>
          <TabsTrigger className="min-h-11 whitespace-normal" value="ledger">
            Sổ giao dịch
          </TabsTrigger>
        </TabsList>
        <TabsContent value="reviews" className="pt-2">
          <PaymentReviewList />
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
          <ReconciliationLedger from={from} to={to} onOpenReview={() => setActiveTab('reviews')} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
