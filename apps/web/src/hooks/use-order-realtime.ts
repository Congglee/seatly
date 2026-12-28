'use client'

import type {
  BillTabClosedEventType,
  BillTabCreatedEventType,
  BillTabUpdatedEventType,
  OrderBatchCreatedEventType,
  OrderItemStatusChangedEventType,
  OrderItemsMovedEventType,
  PaymentConfirmedEventType,
  PaymentQrChangedEventType,
  PaymentReviewChangedEventType,
  PaymentSettlementChangedEventType,
  ServiceRequestCreatedEventType,
  ServiceRequestUpdatedEventType,
  SessionClosedEventType,
  SessionTableMovedEventType,
} from '@seatly/shared'
import {
  billTabRealtimeEvents,
  orderRealtimeEvents,
  paymentQrRealtimeEvents,
  paymentRealtimeEvents,
  paymentReviewRealtimeEvents,
  paymentSettlementRealtimeEvents,
  serviceRequestRealtimeEvents,
  sessionRealtimeEvents,
} from '@seatly/shared'
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import ordersApi from '@/apis/orders.api'
import envConfig from '@/config/environment'
import { HttpError } from '@/lib/http'
import {
  startOrderRealtimeConnection,
  type RealtimeConnectionStatus,
  type RealtimeSocketLike,
} from '@/lib/utils/order-realtime-connection'

export type { RealtimeConnectionStatus } from '@/lib/utils/order-realtime-connection'

export type OrderRealtimeEvent =
  | {
      type: 'batch.created'
      payload: OrderBatchCreatedEventType
    }
  | {
      type: 'item.status_changed'
      payload: OrderItemStatusChangedEventType
    }
  | {
      type: 'bill_tab.created'
      payload: BillTabCreatedEventType
    }
  | {
      type: 'bill_tab.updated'
      payload: BillTabUpdatedEventType
    }
  | {
      type: 'bill_tab.closed'
      payload: BillTabClosedEventType
    }
  | {
      type: 'order.items_moved'
      payload: OrderItemsMovedEventType
    }
  | {
      type: 'service_request.created'
      payload: ServiceRequestCreatedEventType
    }
  | {
      type: 'service_request.updated'
      payload: ServiceRequestUpdatedEventType
    }
  | {
      type: 'payment.confirmed'
      payload: PaymentConfirmedEventType
    }
  | {
      type: 'session.closed'
      payload: SessionClosedEventType
    }
  | {
      type: 'session.table_moved'
      payload: SessionTableMovedEventType
    }
  | {
      type: 'payment.qr.changed'
      payload: PaymentQrChangedEventType
    }
  | {
      type: 'payment.settlement.changed'
      payload: PaymentSettlementChangedEventType
    }
  | {
      type: 'payment.review.changed'
      payload: PaymentReviewChangedEventType
    }

interface UseOrderRealtimeOptions {
  mode: 'guest' | 'staff' | 'kitchen'
  enabled?: boolean
  onEvent?: (event: OrderRealtimeEvent) => void
  onConnect?: () => void
  onTerminalTokenError?: (error: unknown) => void
}

const getRealtimeToken = (mode: UseOrderRealtimeOptions['mode']) => {
  if (mode === 'guest') return ordersApi.guest.getRealtimeToken()
  if (mode === 'kitchen') return ordersApi.kitchen.getRealtimeToken()
  return ordersApi.staff.getRealtimeToken()
}

const subscribeRetry = (listener: () => void) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}

  const handleOnline = () => listener()
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible' && (typeof navigator === 'undefined' || navigator.onLine)) {
      listener()
    }
  }

  window.addEventListener('online', handleOnline)
  document.addEventListener('visibilitychange', handleVisibilityChange)

  return () => {
    window.removeEventListener('online', handleOnline)
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
}

export const useOrderRealtime = ({
  mode,
  enabled = true,
  onEvent,
  onConnect,
  onTerminalTokenError,
}: UseOrderRealtimeOptions) => {
  const [status, setStatus] = useState<RealtimeConnectionStatus>(enabled ? 'connecting' : 'disconnected')
  const callbacksRef = useRef({
    onEvent,
    onConnect,
    onTerminalTokenError,
  })

  useEffect(() => {
    callbacksRef.current = {
      onEvent,
      onConnect,
      onTerminalTokenError,
    }
  }, [onEvent, onConnect, onTerminalTokenError])

  useEffect(() => {
    if (!enabled) {
      setStatus('disconnected')
      return
    }

    return startOrderRealtimeConnection({
      getToken: () => getRealtimeToken(mode),
      createSocket: (token) =>
        io(envConfig.NEXT_PUBLIC_API_URL, {
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
          autoConnect: false,
          auth: { token },
        }) as unknown as RealtimeSocketLike,
      getTokenErrorStatus: (error) => (error instanceof HttpError ? error.status : undefined),
      subscribeRetry,
      onStatusChange: setStatus,
      onConnect: () => callbacksRef.current.onConnect?.(),
      onTerminalTokenError: (error) => callbacksRef.current.onTerminalTokenError?.(error),
      onEvent: (type, payload) => {
        if (type === 'batch.created') {
          callbacksRef.current.onEvent?.({
            type: 'batch.created',
            payload: payload as OrderBatchCreatedEventType,
          })
          return
        }

        if (type === 'bill_tab.created') {
          callbacksRef.current.onEvent?.({
            type: 'bill_tab.created',
            payload: payload as BillTabCreatedEventType,
          })
          return
        }

        if (type === 'bill_tab.updated') {
          callbacksRef.current.onEvent?.({
            type: 'bill_tab.updated',
            payload: payload as BillTabUpdatedEventType,
          })
          return
        }

        if (type === 'bill_tab.closed') {
          callbacksRef.current.onEvent?.({
            type: 'bill_tab.closed',
            payload: payload as BillTabClosedEventType,
          })
          return
        }

        if (type === 'order.items_moved') {
          callbacksRef.current.onEvent?.({
            type: 'order.items_moved',
            payload: payload as OrderItemsMovedEventType,
          })
          return
        }

        if (type === 'service_request.created') {
          callbacksRef.current.onEvent?.({
            type: 'service_request.created',
            payload: payload as ServiceRequestCreatedEventType,
          })
          return
        }

        if (type === 'service_request.updated') {
          callbacksRef.current.onEvent?.({
            type: 'service_request.updated',
            payload: payload as ServiceRequestUpdatedEventType,
          })
          return
        }

        if (type === 'payment.confirmed') {
          callbacksRef.current.onEvent?.({
            type: 'payment.confirmed',
            payload: payload as PaymentConfirmedEventType,
          })
          return
        }

        if (type === 'session.closed') {
          callbacksRef.current.onEvent?.({
            type: 'session.closed',
            payload: payload as SessionClosedEventType,
          })
          return
        }

        if (type === 'session.table_moved') {
          callbacksRef.current.onEvent?.({
            type: 'session.table_moved',
            payload: payload as SessionTableMovedEventType,
          })
          return
        }

        if (type === 'payment.qr.changed') {
          callbacksRef.current.onEvent?.({
            type: 'payment.qr.changed',
            payload: payload as PaymentQrChangedEventType,
          })
          return
        }

        if (type === 'payment.settlement.changed') {
          callbacksRef.current.onEvent?.({
            type: 'payment.settlement.changed',
            payload: payload as PaymentSettlementChangedEventType,
          })
          return
        }

        if (type === 'payment.review.changed') {
          callbacksRef.current.onEvent?.({
            type: 'payment.review.changed',
            payload: payload as PaymentReviewChangedEventType,
          })
          return
        }

        callbacksRef.current.onEvent?.({
          type: 'item.status_changed',
          payload: payload as OrderItemStatusChangedEventType,
        })
      },
      batchCreatedEvent: orderRealtimeEvents.batchCreated,
      itemStatusChangedEvent: orderRealtimeEvents.itemStatusChanged,
      billTabCreatedEvent: billTabRealtimeEvents.created,
      billTabUpdatedEvent: billTabRealtimeEvents.updated,
      billTabClosedEvent: billTabRealtimeEvents.closed,
      itemsMovedEvent: billTabRealtimeEvents.itemsMoved,
      serviceRequestCreatedEvent: serviceRequestRealtimeEvents.created,
      serviceRequestUpdatedEvent: serviceRequestRealtimeEvents.updated,
      paymentConfirmedEvent: paymentRealtimeEvents.confirmed,
      sessionClosedEvent: sessionRealtimeEvents.closed,
      sessionTableMovedEvent: sessionRealtimeEvents.tableMoved,
      paymentQrChangedEvent: paymentQrRealtimeEvents.changed,
      paymentSettlementChangedEvent: paymentSettlementRealtimeEvents.changed,
      paymentReviewChangedEvent: paymentReviewRealtimeEvents.changed,
    })
  }, [enabled, mode])

  return { status }
}
