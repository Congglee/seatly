'use client'

import type { OrderBatchCreatedEventType, OrderItemStatusChangedEventType } from '@seatly/shared'
import { orderRealtimeEvents } from '@seatly/shared'
import { useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import ordersApi from '@/apis/orders.api'
import envConfig from '@/config/environment'

export type RealtimeConnectionStatus = 'connecting' | 'connected' | 'disconnected'

export type OrderRealtimeEvent =
  | {
      type: 'batch.created'
      payload: OrderBatchCreatedEventType
    }
  | {
      type: 'item.status_changed'
      payload: OrderItemStatusChangedEventType
    }

interface UseOrderRealtimeOptions {
  mode: 'guest' | 'staff' | 'kitchen'
  enabled?: boolean
  onEvent?: (event: OrderRealtimeEvent) => void
  onReconnect?: () => void
}

export const useOrderRealtime = ({ mode, enabled = true, onEvent, onReconnect }: UseOrderRealtimeOptions) => {
  const [status, setStatus] = useState<RealtimeConnectionStatus>('connecting')
  const callbacksRef = useRef({ onEvent, onReconnect })

  useEffect(() => {
    callbacksRef.current = { onEvent, onReconnect }
  }, [onEvent, onReconnect])

  useEffect(() => {
    if (!enabled) {
      setStatus('disconnected')
      return
    }

    let cancelled = false
    let hasConnected = false
    let socket: Socket | null = null

    setStatus('connecting')
    socket = io(envConfig.NEXT_PUBLIC_API_URL, {
      transports: ['websocket'],
      reconnection: true,
      auth: (callback) => {
        const tokenRequest =
          mode === 'guest'
            ? ordersApi.guest.getRealtimeToken()
            : mode === 'kitchen'
              ? ordersApi.kitchen.getRealtimeToken()
              : ordersApi.staff.getRealtimeToken()

        void tokenRequest.then(({ token }) => callback({ token })).catch(() => callback({}))
      },
    })

    socket.on('connect', () => {
      if (cancelled) return

      setStatus('connected')

      if (hasConnected) {
        callbacksRef.current.onReconnect?.()
      }

      hasConnected = true
    })
    socket.on('disconnect', () => {
      if (!cancelled) setStatus('disconnected')
    })
    socket.on('connect_error', () => {
      if (!cancelled) setStatus('disconnected')
    })
    socket.on(orderRealtimeEvents.batchCreated, (payload: OrderBatchCreatedEventType) => {
      callbacksRef.current.onEvent?.({
        type: 'batch.created',
        payload,
      })
    })
    socket.on(orderRealtimeEvents.itemStatusChanged, (payload: OrderItemStatusChangedEventType) => {
      callbacksRef.current.onEvent?.({
        type: 'item.status_changed',
        payload,
      })
    })

    return () => {
      cancelled = true
      socket?.disconnect()
      socket = null
    }
  }, [enabled, mode])

  return { status }
}
