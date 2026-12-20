'use client'

import type { OrderRealtimeEvent } from '@/hooks/use-order-realtime'
import { isClosedGuestSession } from '@/lib/guest/errors'
import { guestQueryKeys, useGuestPaymentResultQuery } from '@/queries/use-guest'
import type {
  GuestPaymentResultPaymentType,
  GuestPaymentResultType,
  PaymentConfirmedEventType,
  SessionDetailType,
} from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'

interface UseGuestSessionOutcomeOptions {
  session?: SessionDetailType
  sessionError?: unknown
}

interface GuestPaidResult {
  tableName: string
  guestDisplayName: string | null
  payment: GuestPaymentResultPaymentType
}

export const useGuestSessionOutcome = ({ session, sessionError }: UseGuestSessionOutcomeOptions) => {
  const queryClient = useQueryClient()
  const [confirmedEvent, setConfirmedEvent] = useState<PaymentConfirmedEventType | null>(null)
  const [closedByPayment, setClosedByPayment] = useState(false)
  const paymentHandledRef = useRef(false)
  const sessionId = session?.id
  const isClosedError = isClosedGuestSession(sessionError)
  const shouldLoadResult = isClosedError || closedByPayment || confirmedEvent !== null
  const paymentResultQuery = useGuestPaymentResultQuery(shouldLoadResult)
  const localResult: GuestPaymentResultType | null = confirmedEvent
    ? {
        sessionId: confirmedEvent.sessionId,
        status: 'PAID',
        tableName: session?.table.name ?? '',
        guestDisplayName: session?.guestDisplayName ?? null,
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
          guestDisplayName: result.guestDisplayName,
          payment: result.payment,
        }
      : null
  const isResolving =
    !paidResult &&
    shouldLoadResult &&
    (paymentResultQuery.isLoading || paymentResultQuery.isFetching || (!paymentResultQuery.isError && !result))

  const handleRealtimeEvent = (event: OrderRealtimeEvent) => {
    if (paymentHandledRef.current) {
      return true
    }

    if (event.type === 'payment.confirmed' && (!sessionId || event.payload.sessionId === sessionId)) {
      paymentHandledRef.current = true
      setConfirmedEvent(event.payload)
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.paymentResult })
      return true
    }

    if (
      event.type === 'session.closed' &&
      event.payload.closeReason === 'PAYMENT_CONFIRMED' &&
      (!sessionId || event.payload.sessionId === sessionId)
    ) {
      paymentHandledRef.current = true
      setClosedByPayment(true)
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.paymentResult })
      return true
    }

    return false
  }

  return { paidResult, isResolving, handleRealtimeEvent }
}
