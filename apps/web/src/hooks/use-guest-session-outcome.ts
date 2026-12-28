'use client'

import type { OrderRealtimeEvent } from '@/hooks/use-order-realtime'
import { isClosedGuestTab } from '@/lib/guest/errors'
import { guestQueryKeys, useGuestPaymentResultQuery } from '@/queries/use-guest'
import type {
  GuestPaymentResultPaymentType,
  GuestTabDetailType,
  GuestTabPaymentResultType,
  PaymentConfirmedEventType,
} from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

interface UseGuestSessionOutcomeOptions {
  tabDetail?: GuestTabDetailType
  tabError?: unknown
}

interface GuestPaidResult {
  tableName: string
  tabLabel: string
  payment: GuestPaymentResultPaymentType
}

export const useGuestSessionOutcome = ({ tabDetail, tabError }: UseGuestSessionOutcomeOptions) => {
  const queryClient = useQueryClient()
  const [confirmedEvent, setConfirmedEvent] = useState<PaymentConfirmedEventType | null>(null)
  const [closedByTab, setClosedByTab] = useState(false)
  const tab = tabDetail?.tab
  const session = tabDetail?.session
  const tabId = tab?.id
  const sessionId = session?.id
  const isClosedError = isClosedGuestTab(tabError)
  const shouldLoadResult = isClosedError || closedByTab || confirmedEvent !== null
  const paymentResultQuery = useGuestPaymentResultQuery(shouldLoadResult)
  const localResult: GuestTabPaymentResultType | null =
    confirmedEvent && tabId && sessionId
      ? {
          tabId,
          sessionId,
          tabLabel: tab?.label ?? '',
          tableName: session?.table.name ?? '',
          status: 'PAID',
          closedAt: confirmedEvent.confirmedAt,
          payment: {
            method: confirmedEvent.method,
            amountDueVnd: confirmedEvent.amountDueVnd,
            amountReceivedVnd: confirmedEvent.amountReceivedVnd,
            reconciliation: confirmedEvent.reconciliation,
            confirmedAt: confirmedEvent.confirmedAt,
          },
        }
      : null
  const result = paymentResultQuery.data ?? localResult
  const paidResult: GuestPaidResult | null =
    result?.status === 'PAID' && result.payment
      ? {
          tableName: result.tableName,
          tabLabel: result.tabLabel,
          payment: result.payment,
        }
      : null
  const isResolving =
    !paidResult &&
    shouldLoadResult &&
    (paymentResultQuery.isLoading || paymentResultQuery.isFetching || (!paymentResultQuery.isError && !result))

  const handleRealtimeEvent = (event: OrderRealtimeEvent) => {
    if (event.type === 'payment.confirmed' && (!tabId || event.payload.tabId === tabId)) {
      setConfirmedEvent(event.payload)
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.paymentResult })
      return true
    }

    if (event.type === 'bill_tab.closed' && (!tabId || event.payload.tabId === tabId)) {
      setClosedByTab(true)
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.paymentResult })
      return true
    }

    if (event.type === 'session.closed' && (!sessionId || event.payload.sessionId === sessionId)) {
      setClosedByTab(true)
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.paymentResult })
      return true
    }

    return false
  }

  return {
    paidResult,
    isResolving,
    handleRealtimeEvent,
  }
}
