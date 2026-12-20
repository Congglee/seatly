import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { performance } from 'node:perf_hooks'
import { PrismaNeon } from '@prisma/adapter-neon'
import { hash as hashPassword } from 'bcryptjs'
import { PrismaClient } from '../src/generated/prisma/client'

const envPath = path.resolve('.env')

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath)
}

const connectionString = process.env.DATABASE_URL
const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!connectionString) {
  throw new Error('DATABASE_URL is required to run the API benchmark')
}

if (!seedPassword || seedPassword.length < 6) {
  throw new Error('SEED_STAFF_PASSWORD with at least 6 characters is required to run the API benchmark')
}

const baseUrl = (process.env.BENCHMARK_BASE_URL ?? 'http://localhost:8080').replace(/\/$/, '')
const samplesArg = process.argv.find((argument) => argument.startsWith('--samples='))
const sampleCount = Number(samplesArg?.slice('--samples='.length) ?? process.env.BENCHMARK_SAMPLES ?? 20)

if (!Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > 200) {
  throw new Error('Sample count must be an integer between 1 and 200')
}

const adapter = new PrismaNeon({ connectionString })
const prisma = new PrismaClient({ adapter })

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface BenchmarkSummary {
  endpoint: string
  samples: number
  averageMs: number
  p50Ms: number
  p95Ms: number
  maxMs: number
}

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
})

const jsonAuthHeaders = (token: string) => ({
  ...authHeaders(token),
  'content-type': 'application/json',
})

const percentile = (sortedValues: number[], ratio: number) => {
  const index = Math.min(sortedValues.length - 1, Math.max(0, Math.ceil(ratio * sortedValues.length) - 1))
  return sortedValues[index]
}

const summarize = (endpoint: string, durations: number[]): BenchmarkSummary => {
  const sorted = [...durations].sort((left, right) => left - right)
  const total = durations.reduce((sum, duration) => sum + duration, 0)

  return {
    endpoint,
    samples: durations.length,
    averageMs: total / durations.length,
    p50Ms: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    maxMs: sorted[sorted.length - 1],
  }
}

const toVietnamDate = (value: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value)
  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

const timedJsonRequest = async (label: string, url: string, init: RequestInit) => {
  const startedAt = performance.now()
  const response = await fetch(url, init)
  const text = await response.text()
  const durationMs = performance.now() - startedAt

  if (!response.ok) {
    throw new Error(`${label} failed with ${response.status}: ${text.slice(0, 300)}`)
  }

  return {
    body: text ? (JSON.parse(text) as unknown) : null,
    durationMs,
  }
}

const formatValue = (value: number) => value.toFixed(1)

const main = async () => {
  const fixtureId = randomUUID()
  const restaurantId = randomUUID()
  const userIds: string[] = []

  try {
    const healthResponse = await fetch(`${baseUrl}/health`).catch((error: unknown) => {
      throw new Error(`Unable to reach API at ${baseUrl}: ${error instanceof Error ? error.message : 'unknown error'}`)
    })

    if (!healthResponse.ok) {
      throw new Error(`API health check failed with ${healthResponse.status}`)
    }

    await prisma.restaurant.create({
      data: {
        id: restaurantId,
        name: `benchmark-api-${fixtureId.slice(0, 8)}`,
        status: 'ACTIVE',
      },
    })
    await prisma.restaurantSetting.create({
      data: {
        restaurantId,
        kitchenBufferMinutes: 5,
        sessionWarningMinutes: 90,
      },
    })

    const passwordHash = await hashPassword(seedPassword, 10)
    const roleConfigs: Array<{ key: RoleKey; role: 'OWNER' | 'EMPLOYEE' | 'KITCHEN' }> = [
      { key: 'owner', role: 'OWNER' },
      { key: 'employee', role: 'EMPLOYEE' },
      { key: 'kitchen', role: 'KITCHEN' },
    ]
    const emails = {} as Record<RoleKey, string>

    for (const config of roleConfigs) {
      const userId = randomUUID()
      const email = `benchmark-${config.key}-${fixtureId}@seatly.local`
      emails[config.key] = email
      userIds.push(userId)

      await prisma.user.create({
        data: {
          id: userId,
          email,
          displayName: `Benchmark ${config.key}`,
          passwordHash,
        },
      })
      await prisma.membership.create({
        data: {
          userId,
          restaurantId,
          role: config.role,
          status: 'ACTIVE',
        },
      })
    }

    const table = await prisma.diningTable.create({
      data: {
        restaurantId,
        name: 'Benchmark Table',
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
      },
    })
    const category = await prisma.menuCategory.create({
      data: {
        restaurantId,
        name: 'Benchmark Category',
      },
    })
    const tea = await prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: category.id,
        name: 'Benchmark Tea',
        priceVnd: 5_000,
        prepMinutes: 1,
      },
    })
    await prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: category.id,
        name: 'Benchmark Pho',
        priceVnd: 70_000,
        prepMinutes: 10,
      },
    })

    const tokens = {} as Record<RoleKey, string>

    for (const config of roleConfigs) {
      const login = await timedJsonRequest('POST /auth/login', `${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: emails[config.key],
          password: seedPassword,
        }),
      })
      const accessToken = (login.body as { accessToken?: string }).accessToken

      if (!accessToken) {
        throw new Error(`Login response for ${config.key} is missing accessToken`)
      }

      tokens[config.key] = accessToken
    }

    const openSession = await timedJsonRequest('POST /guest/sessions', `${baseUrl}/guest/sessions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        qrToken: table.qrToken,
        guestDisplayName: 'Benchmark Guest',
      }),
    })
    const sessionId = (openSession.body as { id?: string }).id
    const guestToken = (openSession.body as { guestSessionToken?: string }).guestSessionToken

    if (!sessionId || !guestToken) {
      throw new Error('Guest session response is missing id or guestSessionToken')
    }

    const results: BenchmarkSummary[] = []
    const measureRead = async (endpoint: string, url: string, token: string) => {
      const init: RequestInit = {
        method: 'GET',
        headers: authHeaders(token),
      }

      await timedJsonRequest(endpoint, url, init)
      const durations: number[] = []

      for (let index = 0; index < sampleCount; index++) {
        const { durationMs } = await timedJsonRequest(endpoint, url, init)
        durations.push(durationMs)
      }

      results.push(summarize(endpoint, durations))
    }

    const today = toVietnamDate(new Date())

    await measureRead('GET /guest/sessions/:id/menu', `${baseUrl}/guest/sessions/${sessionId}/menu`, guestToken)
    await measureRead('GET /guest/sessions/:id/orders', `${baseUrl}/guest/sessions/${sessionId}/orders`, guestToken)
    await measureRead('GET /menu/items', `${baseUrl}/menu/items`, tokens.employee)
    await measureRead('GET /tables', `${baseUrl}/tables`, tokens.employee)
    await measureRead('GET /orders?view=active', `${baseUrl}/orders?view=active`, tokens.employee)
    await measureRead('GET /kitchen/queue', `${baseUrl}/kitchen/queue`, tokens.kitchen)
    await measureRead('GET /sessions/:id/bill', `${baseUrl}/sessions/${sessionId}/bill`, tokens.employee)
    await measureRead('GET /reports/overview', `${baseUrl}/reports/overview?from=${today}&to=${today}`, tokens.owner)

    const createdItemIds: string[] = []
    const orderDurations: number[] = []

    for (let index = 0; index < sampleCount; index++) {
      const { body, durationMs } = await timedJsonRequest(
        'POST /guest/sessions/:id/orders',
        `${baseUrl}/guest/sessions/${sessionId}/orders`,
        {
          method: 'POST',
          headers: jsonAuthHeaders(guestToken),
          body: JSON.stringify({
            idempotencyKey: randomUUID(),
            items: [{ menuItemId: tea.id, quantity: 1 }],
          }),
        },
      )
      const orderItems = (body as { orderItems?: Array<{ id?: string }> }).orderItems ?? []
      const itemId = orderItems[0]?.id

      if (!itemId) {
        throw new Error('Order response is missing orderItems[0].id')
      }

      createdItemIds.push(itemId)
      orderDurations.push(durationMs)
    }

    results.push(summarize('POST /guest/sessions/:id/orders', orderDurations))

    const kitchenDurations: number[] = []

    for (const itemId of createdItemIds) {
      const { durationMs } = await timedJsonRequest(
        'PATCH /kitchen/items/:id/status',
        `${baseUrl}/kitchen/items/${itemId}/status`,
        {
          method: 'PATCH',
          headers: jsonAuthHeaders(tokens.kitchen),
          body: JSON.stringify({ status: 'ACCEPTED' }),
        },
      )
      kitchenDurations.push(durationMs)
    }

    results.push(summarize('PATCH /kitchen/items/:id/status', kitchenDurations))

    const serviceRequestCreateDurations: number[] = []
    const serviceRequestUpdateDurations: number[] = []

    for (let index = 0; index < sampleCount; index++) {
      const created = await timedJsonRequest(
        'POST /guest/sessions/:id/service-requests',
        `${baseUrl}/guest/sessions/${sessionId}/service-requests`,
        {
          method: 'POST',
          headers: jsonAuthHeaders(guestToken),
          body: JSON.stringify({ type: 'CALL_STAFF' }),
        },
      )
      const requestId = (created.body as { id?: string }).id

      if (!requestId) {
        throw new Error('Service request response is missing id')
      }

      serviceRequestCreateDurations.push(created.durationMs)

      const acknowledged = await timedJsonRequest(
        'PATCH /service-requests/:id/status',
        `${baseUrl}/service-requests/${requestId}/status`,
        {
          method: 'PATCH',
          headers: jsonAuthHeaders(tokens.employee),
          body: JSON.stringify({ status: 'ACKNOWLEDGED' }),
        },
      )
      serviceRequestUpdateDurations.push(acknowledged.durationMs)

      const done = await timedJsonRequest(
        'PATCH /service-requests/:id/status',
        `${baseUrl}/service-requests/${requestId}/status`,
        {
          method: 'PATCH',
          headers: jsonAuthHeaders(tokens.employee),
          body: JSON.stringify({ status: 'DONE' }),
        },
      )
      serviceRequestUpdateDurations.push(done.durationMs)
    }

    results.push(summarize('POST /guest/sessions/:id/service-requests', serviceRequestCreateDurations))
    results.push(summarize('PATCH /service-requests/:id/status', serviceRequestUpdateDurations))

    console.log(`API benchmark (sequential, samples=${sampleCount}, baseUrl=${baseUrl})`)
    console.table(
      results.map((result) => ({
        endpoint: result.endpoint,
        samples: result.samples,
        'avg ms': formatValue(result.averageMs),
        'p50 ms': formatValue(result.p50Ms),
        'p95 ms': formatValue(result.p95Ms),
        'max ms': formatValue(result.maxMs),
      })),
    )
  } finally {
    await prisma.auditLog.deleteMany({ where: { restaurantId } })
    await prisma.payment.deleteMany({ where: { restaurantId } })
    await prisma.sepayTransaction.deleteMany({ where: { restaurantId } })
    await prisma.paymentQr.deleteMany({ where: { restaurantId } })
    await prisma.serviceRequest.deleteMany({ where: { restaurantId } })
    await prisma.orderItemStatusHistory.deleteMany({ where: { restaurantId } })
    await prisma.orderItemOption.deleteMany({
      where: {
        orderItem: {
          restaurantId,
        },
      },
    })
    await prisma.orderItem.deleteMany({ where: { restaurantId } })
    await prisma.orderBatch.deleteMany({ where: { restaurantId } })
    await prisma.sessionTableMove.deleteMany({ where: { restaurantId } })
    await prisma.session.deleteMany({ where: { restaurantId } })
    await prisma.menuOption.deleteMany({ where: { restaurantId } })
    await prisma.menuItem.deleteMany({ where: { restaurantId } })
    await prisma.menuCategory.deleteMany({ where: { restaurantId } })
    await prisma.diningTable.deleteMany({ where: { restaurantId } })
    await prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } })
    await prisma.membership.deleteMany({ where: { restaurantId } })
    await prisma.user.deleteMany({ where: { id: { in: userIds } } })
    await prisma.restaurantLimit.deleteMany({ where: { restaurantId } })
    await prisma.restaurantSetting.deleteMany({ where: { restaurantId } })
    await prisma.restaurantPaymentAccount.deleteMany({ where: { restaurantId } })
    await prisma.restaurant.deleteMany({ where: { id: restaurantId } })
  }
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
