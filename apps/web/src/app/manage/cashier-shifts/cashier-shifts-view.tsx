'use client'

import CurrentShiftCard from '@/app/manage/cashier-shifts/_components/current-shift-card'
import CurrentShiftSkeleton from '@/app/manage/cashier-shifts/_components/current-shift-skeleton'
import OpenShiftCard from '@/app/manage/cashier-shifts/_components/open-shift-card'
import ShiftHistoryCard from '@/app/manage/cashier-shifts/_components/shift-history-card'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  cashierShiftQueryKeys,
  useCashierShiftHistoryQuery,
  useCurrentCashierShiftQuery,
} from '@/queries/use-cashier-shifts'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'

export default function CashierShiftsView() {
  const queryClient = useQueryClient()
  const currentQuery = useCurrentCashierShiftQuery()
  const historyQuery = useCashierShiftHistoryQuery()
  const currentShift = currentQuery.data?.shift ?? null
  const pendingSepay = currentQuery.data?.pendingSepay ?? { count: 0, amountVnd: 0 }

  useOrderRealtime({
    mode: 'staff',
    onEvent: (event) => {
      if (
        event.type === 'payment.confirmed' ||
        event.type === 'payment.settlement.changed' ||
        event.type === 'payment.review.changed' ||
        event.type === 'session.closed'
      ) {
        void queryClient.invalidateQueries({ queryKey: cashierShiftQueryKeys.root })
      }
    },
    onConnect: () => {
      void queryClient.invalidateQueries({ queryKey: cashierShiftQueryKeys.root })
    },
  })

  return (
    <div className="mt-5 space-y-5">
      {currentQuery.isLoading ? (
        <CurrentShiftSkeleton />
      ) : currentQuery.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon />
          <AlertTitle>Không thể tải ca thu ngân hiện tại</AlertTitle>
          <AlertDescription>{getApiErrorMessage(currentQuery.error)}</AlertDescription>
          <AlertAction>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 px-3"
              onClick={() => void currentQuery.refetch()}
            >
              <ArrowsClockwiseIcon data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : currentShift ? (
        <CurrentShiftCard
          shift={currentShift}
          pendingSepay={pendingSepay}
          isRefreshing={currentQuery.isFetching}
          onRefresh={() => void currentQuery.refetch()}
        />
      ) : (
        <OpenShiftCard />
      )}

      <ShiftHistoryCard
        shifts={historyQuery.data?.shifts ?? []}
        isLoading={historyQuery.isLoading}
        error={historyQuery.isError ? historyQuery.error : null}
        isRefreshing={historyQuery.isFetching}
        onRefresh={() => void historyQuery.refetch()}
      />
    </div>
  )
}
