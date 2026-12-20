import assert from 'node:assert/strict'
import test from 'node:test'
import { startOrderRealtimeConnection } from '../src/lib/utils/order-realtime-connection.ts'

class FakeSocket {
  constructor(token) {
    this.token = token
    this.listeners = new Map()
    this.connectCalled = false
    this.disconnected = false
  }

  on(event, listener) {
    const listeners = this.listeners.get(event) ?? []
    listeners.push(listener)
    this.listeners.set(event, listeners)
  }

  removeAllListeners() {
    this.listeners.clear()
  }

  connect() {
    this.connectCalled = true
  }

  disconnect() {
    this.disconnected = true
  }

  emit(event, ...args) {
    for (const listener of this.listeners.get(event) ?? []) {
      listener(...args)
    }
  }
}

const waitFor = async (predicate, timeoutMs = 200) => {
  const deadline = Date.now() + timeoutMs

  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for condition')
    await new Promise((resolve) => setTimeout(resolve, 2))
  }
}

const createErrorWithStatus = (status) => Object.assign(new Error(`HTTP ${status}`), { status })

test('retries token fetch after transient 503 and connects with the fresh token', async () => {
  const statuses = []
  const sockets = []
  let tokenCalls = 0
  let connectCount = 0

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1

      if (tokenCalls === 1) {
        throw createErrorWithStatus(503)
      }

      return { token: 'token-after-retry' }
    },
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    getTokenErrorStatus: (error) => error?.status,
    onStatusChange: (status) => statuses.push(status),
    onConnect: () => {
      connectCount += 1
    },
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 5,
    maxRetryDelayMs: 10,
  })

  await waitFor(() => sockets.length === 1)

  assert.equal(tokenCalls, 2)
  assert.equal(sockets[0].token, 'token-after-retry')
  assert.deepEqual(statuses, ['connecting', 'disconnected'])

  sockets[0].emit('connect')

  assert.equal(connectCount, 1)
  assert.deepEqual(statuses, ['connecting', 'disconnected', 'connected'])

  stop()
  assert.equal(sockets[0].disconnected, true)
})

test('does not retry non-retryable token errors such as 401', async () => {
  const statuses = []
  const sockets = []
  const terminalErrors = []
  let tokenCalls = 0

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1
      throw createErrorWithStatus(401)
    },
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    getTokenErrorStatus: (error) => error?.status,
    onStatusChange: (status) => statuses.push(status),
    onTerminalTokenError: (error) => terminalErrors.push(error),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 5,
    maxRetryDelayMs: 10,
  })

  await new Promise((resolve) => setTimeout(resolve, 30))

  assert.equal(tokenCalls, 1)
  assert.equal(sockets.length, 0)
  assert.deepEqual(statuses, ['connecting', 'disconnected'])
  assert.equal(terminalErrors.length, 1)
  assert.equal(terminalErrors[0].status, 401)

  stop()
})

test('reconnects with a new token after the server disconnects the socket', async () => {
  const statuses = []
  const sockets = []
  let tokenCalls = 0
  let connectCount = 0
  const events = []

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1
      return { token: `token-${tokenCalls}` }
    },
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: (status) => statuses.push(status),
    onConnect: () => {
      connectCount += 1
    },
    onEvent: (type, payload) => events.push({ type, payload }),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 5,
    maxRetryDelayMs: 10,
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('order.batch.created', { batchId: 'batch-1' })

  sockets[0].emit('disconnect', 'io server disconnect')
  await waitFor(() => sockets.length === 2)
  sockets[1].emit('connect')

  assert.equal(tokenCalls, 2)
  assert.deepEqual(
    sockets.map((socket) => socket.token),
    ['token-1', 'token-2'],
  )
  assert.equal(connectCount, 2)
  assert.deepEqual(statuses, ['connecting', 'connected', 'disconnected', 'connected'])
  assert.deepEqual(events, [{ type: 'batch.created', payload: { batchId: 'batch-1' } }])

  stop()
})

test('cancels a pending retry when stopped', async () => {
  let tokenCalls = 0

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1
      throw createErrorWithStatus(503)
    },
    createSocket: (token) => new FakeSocket(token),
    getTokenErrorStatus: (error) => error?.status,
    onStatusChange: () => {},
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 20,
    maxRetryDelayMs: 20,
  })

  await waitFor(() => tokenCalls === 1)
  stop()
  await new Promise((resolve) => setTimeout(resolve, 40))

  assert.equal(tokenCalls, 1)
})

test('forwards service request realtime events when configured', async () => {
  const events = []
  const sockets = []

  const stop = startOrderRealtimeConnection({
    getToken: async () => ({ token: 'token-1' }),
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: () => {},
    onEvent: (type, payload) => events.push({ type, payload }),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    serviceRequestCreatedEvent: 'service_request.created',
    serviceRequestUpdatedEvent: 'service_request.updated',
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('service_request.created', { requestId: 'request-1' })
  sockets[0].emit('service_request.updated', { requestId: 'request-1' })

  assert.deepEqual(events, [
    { type: 'service_request.created', payload: { requestId: 'request-1' } },
    { type: 'service_request.updated', payload: { requestId: 'request-1' } },
  ])

  stop()
})

test('forwards payment and session close realtime events when configured', async () => {
  const events = []
  const sockets = []

  const stop = startOrderRealtimeConnection({
    getToken: async () => ({ token: 'token-1' }),
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: () => {},
    onEvent: (type, payload) => events.push({ type, payload }),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    paymentConfirmedEvent: 'payment.confirmed',
    sessionClosedEvent: 'session.closed',
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('payment.confirmed', { sessionId: 'session-1' })
  sockets[0].emit('session.closed', { sessionId: 'session-1' })

  assert.deepEqual(events, [
    { type: 'payment.confirmed', payload: { sessionId: 'session-1' } },
    { type: 'session.closed', payload: { sessionId: 'session-1' } },
  ])

  stop()
})

test('forwards payment QR realtime events when configured', async () => {
  const events = []
  const sockets = []

  const stop = startOrderRealtimeConnection({
    getToken: async () => ({ token: 'token-1' }),
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: () => {},
    onEvent: (type, payload) => events.push({ type, payload }),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    paymentQrChangedEvent: 'payment.qr.changed',
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('payment.qr.changed', { sessionId: 'session-1' })

  assert.deepEqual(events, [{ type: 'payment.qr.changed', payload: { sessionId: 'session-1' } }])

  stop()
})

test('forwards payment settlement and review realtime events when configured', async () => {
  const events = []
  const sockets = []

  const stop = startOrderRealtimeConnection({
    getToken: async () => ({ token: 'token-1' }),
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: () => {},
    onEvent: (type, payload) => events.push({ type, payload }),
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    paymentSettlementChangedEvent: 'payment.settlement.changed',
    paymentReviewChangedEvent: 'payment.review.changed',
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('payment.settlement.changed', { sessionId: 'session-1', settlementStatus: 'WAITING_SERVICE' })
  sockets[0].emit('payment.review.changed', { reviewId: 'review-1' })

  assert.deepEqual(events, [
    {
      type: 'payment.settlement.changed',
      payload: { sessionId: 'session-1', settlementStatus: 'WAITING_SERVICE' },
    },
    { type: 'payment.review.changed', payload: { reviewId: 'review-1' } },
  ])

  stop()
})

test('reconnects immediately when a retry trigger fires after a connection error', async () => {
  const statuses = []
  const sockets = []
  const events = []
  let triggerRetry = null
  let unsubscribed = false
  let tokenCalls = 0
  let connectCount = 0

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1
      return { token: `token-${tokenCalls}` }
    },
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: (status) => statuses.push(status),
    onConnect: () => {
      connectCount += 1
    },
    onEvent: (type, payload) => events.push({ type, payload }),
    subscribeRetry: (listener) => {
      triggerRetry = listener
      return () => {
        unsubscribed = true
      }
    },
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 1000,
    maxRetryDelayMs: 1000,
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  sockets[0].emit('connect_error', new Error('network offline'))

  assert.equal(statuses.at(-1), 'disconnected')
  assert.equal(sockets.length, 1)

  triggerRetry()
  await waitFor(() => sockets.length === 2)
  sockets[1].emit('connect')
  sockets[0].emit('order.batch.created', { batchId: 'stale-batch' })
  sockets[1].emit('order.batch.created', { batchId: 'fresh-batch' })

  assert.equal(tokenCalls, 2)
  assert.deepEqual(
    sockets.map((socket) => socket.token),
    ['token-1', 'token-2'],
  )
  assert.equal(connectCount, 2)
  assert.deepEqual(statuses, ['connecting', 'connected', 'disconnected', 'connected'])
  assert.deepEqual(events, [{ type: 'batch.created', payload: { batchId: 'fresh-batch' } }])

  stop()
  assert.equal(unsubscribed, true)
})

test('does not open a duplicate socket when a retry trigger fires while connected', async () => {
  const sockets = []
  let triggerRetry = null
  let tokenCalls = 0

  const stop = startOrderRealtimeConnection({
    getToken: async () => {
      tokenCalls += 1
      return { token: `token-${tokenCalls}` }
    },
    createSocket: (token) => {
      const socket = new FakeSocket(token)
      sockets.push(socket)
      return socket
    },
    onStatusChange: () => {},
    subscribeRetry: (listener) => {
      triggerRetry = listener
      return () => {}
    },
    batchCreatedEvent: 'order.batch.created',
    itemStatusChangedEvent: 'order.item.status_changed',
    initialRetryDelayMs: 5,
    maxRetryDelayMs: 10,
  })

  await waitFor(() => sockets.length === 1)
  sockets[0].emit('connect')
  triggerRetry()
  await new Promise((resolve) => setTimeout(resolve, 20))

  assert.equal(tokenCalls, 1)
  assert.equal(sockets.length, 1)

  stop()
})
