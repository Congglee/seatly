'use client'

import CurrentShiftCard from '@/app/manage/cashier-shifts/_components/current-shift-card'
import CurrentShiftSkeleton from '@/app/manage/cashier-shifts/_components/current-shift-skeleton'
import OpenShiftCard from '@/app/manage/cashier-shifts/_components/open-shift-card'
import ShiftHistoryCard from '@/app/manage/cashier-shifts/_components/shift-history-card'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useCashierShiftHistoryQuery, useCurrentCashierShiftQuery } from '@/queries/use-cashier-shifts'
import { AlertCircle, RefreshCw } from 'lucide-react'

export default function CashierShiftsView() {
  const currentQuery = useCurrentCashierShiftQuery()
  const historyQuery = useCashierShiftHistoryQuery()
  const currentShift = currentQuery.data?.shift ?? null

  return (
    <div className="mt-8 space-y-6">
      {currentQuery.isLoading ? (
        <CurrentShiftSkeleton />
      ) : currentQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Không thể tải ca thu ngân hiện tại</AlertTitle>
          <AlertDescription>{getApiErrorMessage(currentQuery.error)}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="outline" size="sm" onClick={() => void currentQuery.refetch()}>
              <RefreshCw data-icon="inline-start" />
              Thử lại
            </Button>
          </AlertAction>
        </Alert>
      ) : currentShift ? (
        <CurrentShiftCard
          shift={currentShift}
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
