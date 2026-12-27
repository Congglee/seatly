export type RealtimeConnectionStatus = 'connecting' | 'connected' | 'disconnected'

export type RealtimeEventType =
  | 'batch.created'
  | 'item.status_changed'
  | 'bill_tab.created'
  | 'bill_tab.updated'
  | 'bill_tab.closed'
  | 'order.items_moved'
  | 'service_request.created'
  | 'service_request.updated'
  | 'payment.confirmed'
  | 'session.closed'
  | 'session.table_moved'
  | 'payment.qr.changed'
  | 'payment.settlement.changed'
  | 'payment.review.changed'

export interface RealtimeSocketLike {
  on(event: string, listener: (...args: unknown[]) => void): unknown
  removeAllListeners(): unknown
  disconnect(): unknown
  connect(): unknown
}

export interface OrderRealtimeConnectionOptions {
  getToken: () => Promise<{ token: string }>
  createSocket: (token: string) => RealtimeSocketLike
  onStatusChange: (status: RealtimeConnectionStatus) => void
  onConnect?: () => void
  onEvent?: (type: RealtimeEventType, payload: unknown) => void
  onTerminalTokenError?: (error: unknown) => void
  batchCreatedEvent: string
  itemStatusChangedEvent: string
  billTabCreatedEvent?: string
  billTabUpdatedEvent?: string
  billTabClosedEvent?: string
  itemsMovedEvent?: string
  serviceRequestCreatedEvent?: string
  serviceRequestUpdatedEvent?: string
  paymentConfirmedEvent?: string
  sessionClosedEvent?: string
  sessionTableMovedEvent?: string
  paymentQrChangedEvent?: string
  paymentSettlementChangedEvent?: string
  paymentReviewChangedEvent?: string
  getTokenErrorStatus?: (error: unknown) => number | undefined
  subscribeRetry?: (listener: () => void) => () => void
  initialRetryDelayMs?: number
  maxRetryDelayMs?: number
}

const DEFAULT_INITIAL_RETRY_DELAY_MS = 1_000
const DEFAULT_MAX_RETRY_DELAY_MS = 30_000
const NON_RETRYABLE_TOKEN_ERROR_STATUSES = [401, 403, 404, 409]

export const isRetryableRealtimeTokenError = (
  error: unknown,
  getStatus: (error: unknown) => number | undefined = () => undefined,
) => {
  const status = getStatus(error)

  return status === undefined || !NON_RETRYABLE_TOKEN_ERROR_STATUSES.includes(status)
}

export const startOrderRealtimeConnection = (options: OrderRealtimeConnectionOptions) => {
  const initialRetryDelayMs = options.initialRetryDelayMs ?? DEFAULT_INITIAL_RETRY_DELAY_MS
  const maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS
  let disposed = false
  let isConnecting = false
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let socket: RealtimeSocketLike | null = null
  let attempt = 0

  const cleanupSocket = () => {
    const activeSocket = socket
    socket = null

    if (activeSocket) {
      activeSocket.removeAllListeners()
      activeSocket.disconnect()
    }
  }

  const scheduleRetry = () => {
    if (disposed || retryTimer) return

    const delay = Math.min(initialRetryDelayMs * 2 ** Math.min(attempt, 5), maxRetryDelayMs)
    attempt += 1
    retryTimer = setTimeout(() => {
      retryTimer = null
      void connect()
    }, delay)
  }

  const connect = async () => {
    if (disposed || isConnecting || socket) return
    isConnecting = true

    let token: string

    try {
      const response = await options.getToken()
      if (disposed) {
        isConnecting = false
        return
      }
      token = response.token
    } catch (error) {
      isConnecting = false

      if (disposed) return
      options.onStatusChange('disconnected')

      if (!isRetryableRealtimeTokenError(error, options.getTokenErrorStatus)) {
        options.onTerminalTokenError?.(error)
        return
      }

      scheduleRetry()
      return
    }

    if (disposed) {
      isConnecting = false
      return
    }

    isConnecting = false
    const nextSocket = options.createSocket(token)
    socket = nextSocket

    const handleConnectionFailure = () => {
      if (disposed || socket !== nextSocket) return
      options.onStatusChange('disconnected')
      cleanupSocket()
      scheduleRetry()
    }

    nextSocket.on('connect', () => {
      if (disposed || socket !== nextSocket) return
      attempt = 0
      options.onStatusChange('connected')
      options.onConnect?.()
    })
    nextSocket.on('disconnect', handleConnectionFailure)
    nextSocket.on('connect_error', handleConnectionFailure)
    nextSocket.on(options.batchCreatedEvent, (payload: unknown) => {
      if (disposed || socket !== nextSocket) return
      options.onEvent?.('batch.created', payload)
    })
    nextSocket.on(options.itemStatusChangedEvent, (payload: unknown) => {
      if (disposed || socket !== nextSocket) return
      options.onEvent?.('item.status_changed', payload)
    })
    if (options.billTabCreatedEvent) {
      nextSocket.on(options.billTabCreatedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('bill_tab.created', payload)
      })
    }
    if (options.billTabUpdatedEvent) {
      nextSocket.on(options.billTabUpdatedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('bill_tab.updated', payload)
      })
    }
    if (options.billTabClosedEvent) {
      nextSocket.on(options.billTabClosedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('bill_tab.closed', payload)
      })
    }
    if (options.itemsMovedEvent) {
      nextSocket.on(options.itemsMovedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('order.items_moved', payload)
      })
    }
    if (options.serviceRequestCreatedEvent) {
      nextSocket.on(options.serviceRequestCreatedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('service_request.created', payload)
      })
    }
    if (options.serviceRequestUpdatedEvent) {
      nextSocket.on(options.serviceRequestUpdatedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('service_request.updated', payload)
      })
    }
    if (options.paymentConfirmedEvent) {
      nextSocket.on(options.paymentConfirmedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('payment.confirmed', payload)
      })
    }
    if (options.sessionClosedEvent) {
      nextSocket.on(options.sessionClosedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('session.closed', payload)
      })
    }
    if (options.sessionTableMovedEvent) {
      nextSocket.on(options.sessionTableMovedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('session.table_moved', payload)
      })
    }
    if (options.paymentQrChangedEvent) {
      nextSocket.on(options.paymentQrChangedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('payment.qr.changed', payload)
      })
    }
    if (options.paymentSettlementChangedEvent) {
      nextSocket.on(options.paymentSettlementChangedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('payment.settlement.changed', payload)
      })
    }
    if (options.paymentReviewChangedEvent) {
      nextSocket.on(options.paymentReviewChangedEvent, (payload: unknown) => {
        if (disposed || socket !== nextSocket) return
        options.onEvent?.('payment.review.changed', payload)
      })
    }
    nextSocket.connect()
  }

  const retryNow = () => {
    if (disposed) return

    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }

    attempt = 0

    if (!socket && !isConnecting) {
      void connect()
    }
  }
  const unsubscribeRetry = options.subscribeRetry?.(retryNow) ?? (() => {})

  options.onStatusChange('connecting')
  void connect()

  return () => {
    disposed = true
    unsubscribeRetry()

    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }

    cleanupSocket()
  }
}
