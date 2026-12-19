'use client'

import type {
  OrderBatchCreatedEventType,
  OrderItemStatusChangedEventType,
  ServiceRequestCreatedEventType,
  ServiceRequestUpdatedEventType,
} from '@seatly/shared'
import { orderRealtimeEvents, serviceRequestRealtimeEvents } from '@seatly/shared'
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
      type: 'service_request.created'
      payload: ServiceRequestCreatedEventType
    }
  | {
      type: 'service_request.updated'
      payload: ServiceRequestUpdatedEventType
    }

interface UseOrderRealtimeOptions {
  mode: 'guest' | 'staff' | 'kitchen'
  enabled?: boolean
  onEvent?: (event: OrderRealtimeEvent) => void
  onConnect?: () => void
}

const getRealtimeToken = (mode: UseOrderRealtimeOptions['mode']) => {
  if (mode === 'guest') return ordersApi.guest.getRealtimeToken()
  if (mode === 'kitchen') return ordersApi.kitchen.getRealtimeToken()
  return ordersApi.staff.getRealtimeToken()
}

export const useOrderRealtime = ({ mode, enabled = true, onEvent, onConnect }: UseOrderRealtimeOptions) => {
  const [status, setStatus] = useState<RealtimeConnectionStatus>(enabled ? 'connecting' : 'disconnected')
  const callbacksRef = useRef({ onEvent, onConnect })

  useEffect(() => {
    callbacksRef.current = { onEvent, onConnect }
  }, [onEvent, onConnect])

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
      onStatusChange: setStatus,
      onConnect: () => callbacksRef.current.onConnect?.(),
      onEvent: (type, payload) => {
        if (type === 'batch.created') {
          callbacksRef.current.onEvent?.({
            type: 'batch.created',
            payload: payload as OrderBatchCreatedEventType,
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

        callbacksRef.current.onEvent?.({
          type: 'item.status_changed',
          payload: payload as OrderItemStatusChangedEventType,
        })
      },
      batchCreatedEvent: orderRealtimeEvents.batchCreated,
      itemStatusChangedEvent: orderRealtimeEvents.itemStatusChanged,
      serviceRequestCreatedEvent: serviceRequestRealtimeEvents.created,
      serviceRequestUpdatedEvent: serviceRequestRealtimeEvents.updated,
    })
  }, [enabled, mode])

  return { status }
}
