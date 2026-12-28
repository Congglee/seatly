import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { io, type Socket } from 'socket.io-client'
import request from 'supertest'
import { App } from 'supertest/types'
import {
  orderRealtimeEvents,
  paymentRealtimeEvents,
  sessionRealtimeEvents,
  type OrderBatchCreatedEventType,
  type PaymentConfirmedEventType,
  type SessionClosedEventType,
} from '@seatly/shared'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(120_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run service flow e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

const waitForEvent = <T>(socket: Socket, event: string, timeoutMs = 5000) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler)
      reject(new Error(`Timed out waiting for ${event}`))
    }, timeoutMs)

    const handler = (payload: T) => {
      clearTimeout(timer)
      resolve(payload)
    }

    socket.once(event, handler)
  })

const toVietnamDate = (value: string | Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))

  const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`
}

describe('MVP service flow (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  let baseUrl: string
  const fixtureRestaurantIds: string[] = []
  const fixtureUserIds: string[] = []
  const openSockets: Socket[] = []

  const http = () => request(app.getHttpServer())

  const auth = (tenant: TenantFixture, role: RoleKey) => ({
    Authorization: `Bearer ${tenant.tokens[role]}`,
  })

  const createTenantFixture = async (label: string) => {
    const fixtureId = randomUUID()
    const restaurantId = randomUUID()
    const passwordHash = await hashingService.hash(seedPassword)
    const emails = {} as Record<RoleKey, string>
    const userIds = {} as Record<RoleKey, string>
    const membershipIds = {} as Record<RoleKey, string>
    const tokens: Partial<Record<RoleKey, string>> = {}

    await prisma.restaurant.create({
      data: {
        id: restaurantId,
        name: `${label} ${fixtureId.slice(0, 8)}`,
        status: 'ACTIVE',
      },
    })
    await prisma.restaurantSetting.create({
      data: {
        restaurantId,
        sessionWarningMinutes: 90,
        kitchenBufferMinutes: 5,
      },
    })
    await prisma.restaurantLimit.create({
      data: {
        restaurantId,
        maxTables: 30,
        maxMenuItems: 60,
        maxStaff: 8,
      },
    })

    const roleConfigs: Array<{ key: RoleKey; role: 'OWNER' | 'EMPLOYEE' | 'KITCHEN' }> = [
      { key: 'owner', role: 'OWNER' },
      { key: 'employee', role: 'EMPLOYEE' },
      { key: 'kitchen', role: 'KITCHEN' },
    ]

    for (const config of roleConfigs) {
      const userId = randomUUID()
      const membershipId = randomUUID()
      const email = `${label}-${config.key}-${fixtureId}@seatly.local`
      emails[config.key] = email
      userIds[config.key] = userId
      membershipIds[config.key] = membershipId

      await prisma.user.create({
        data: {
          id: userId,
          email,
          displayName: `${label} ${config.key}`,
          passwordHash,
        },
      })
      await prisma.membership.create({
        data: {
          id: membershipId,
          userId,
          restaurantId,
          role: config.role,
          status: 'ACTIVE',
        },
      })
    }

    fixtureRestaurantIds.push(restaurantId)
    fixtureUserIds.push(...Object.values(userIds))

    const fixture: TenantFixture = {
      restaurantId,
      emails,
      userIds,
      membershipIds,
      tokens,
    }

    for (const key of ['owner', 'employee', 'kitchen'] as RoleKey[]) {
      const response = await http().post('/auth/login').send({
        email: emails[key],
        password: seedPassword,
      })

      if (response.status !== 200) {
        throw new Error(`Unable to login ${label} ${key}: ${response.status}`)
      }

      tokens[key] = response.body.accessToken as string
    }

    return fixture
  }

  const createSocket = async (token: string) => {
    const socket = io(baseUrl, {
      auth: {
        token,
      },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    })

    openSockets.push(socket)

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 3000)

      socket.once('connect', () => {
        clearTimeout(timer)
        resolve()
      })
      socket.once('connect_error', (error) => {
        clearTimeout(timer)
        reject(error)
      })
    })

    return socket
  }

  const getRealtimeToken = async (path: string, authorizationToken: string) => {
    const response = await http()
      .post(path)
      .set({ Authorization: `Bearer ${authorizationToken}` })

    expect(response.status).toBe(200)

    return response.body.token as string
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.listen(0)
    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)
    const httpServer = app.getHttpServer() as import('node:http').Server
    const address = httpServer.address()

    if (!address || typeof address === 'string') {
      throw new Error('Unable to resolve test server port')
    }

    baseUrl = `http://127.0.0.1:${address.port}`
  })

  afterAll(async () => {
    for (const socket of openSockets) {
      socket.disconnect()
    }

    if (prisma) {
      if (fixtureRestaurantIds.length > 0) {
        const where = {
          restaurantId: {
            in: fixtureRestaurantIds,
          },
        }

        await prisma.auditLog.deleteMany({ where })
        await prisma.payment.deleteMany({ where })
        await prisma.sepayTransaction.deleteMany({ where })
        await prisma.paymentQr.deleteMany({ where })
        await prisma.serviceRequest.deleteMany({ where })
        await prisma.orderItemTabMove.deleteMany({ where })
        await prisma.orderItemStatusHistory.deleteMany({ where })
        await prisma.orderItemOption.deleteMany({
          where: {
            orderItem: {
              restaurantId: {
                in: fixtureRestaurantIds,
              },
            },
          },
        })
        await prisma.orderItem.deleteMany({ where })
        await prisma.orderBatch.deleteMany({ where })
        await prisma.billTab.deleteMany({ where })
        await prisma.sessionTableMove.deleteMany({ where })
        await prisma.session.deleteMany({ where })
        await prisma.menuOption.deleteMany({ where })
        await prisma.menuItem.deleteMany({ where })
        await prisma.menuCategory.deleteMany({ where })
        await prisma.diningTable.deleteMany({ where })
        await prisma.restaurantLimit.deleteMany({ where })
        await prisma.restaurantSetting.deleteMany({ where })
      }

      if (fixtureUserIds.length > 0) {
        await prisma.refreshToken.deleteMany({
          where: {
            userId: {
              in: fixtureUserIds,
            },
          },
        })
      }

      if (fixtureRestaurantIds.length > 0) {
        const where = {
          restaurantId: {
            in: fixtureRestaurantIds,
          },
        }

        await prisma.membership.deleteMany({ where })
      }

      if (fixtureUserIds.length > 0) {
        await prisma.user.deleteMany({
          where: {
            id: {
              in: fixtureUserIds,
            },
          },
        })
      }

      if (fixtureRestaurantIds.length > 0) {
        await prisma.restaurant.deleteMany({
          where: {
            id: {
              in: fixtureRestaurantIds,
            },
          },
        })
      }
    }

    if (app) {
      await app.close()
    }
  })

  it('runs the MVP service flow from QR ordering to cash payment and Owner report', async () => {
    const tenant = await createTenantFixture('service-flow-e2e')
    const ownerAuth = auth(tenant, 'owner')
    const employeeAuth = auth(tenant, 'employee')
    const kitchenAuth = auth(tenant, 'kitchen')

    const categoryNames = ['Khai vị', 'Món chính', 'Đồ uống']
    const categoryIds = new Map<string, string>()

    for (const name of categoryNames) {
      const response = await http().post('/menu/categories').set(ownerAuth).send({ name })
      expect(response.status).toBe(201)
      categoryIds.set(name, response.body.id as string)
    }

    const itemSpecs = [
      {
        slug: 'goi-cuon',
        category: 'Khai vị',
        name: 'Gỏi cuốn',
        priceVnd: 45_000,
        prepMinutes: 5,
      },
      {
        slug: 'cha-gio',
        category: 'Khai vị',
        name: 'Chả giò',
        priceVnd: 55_000,
        prepMinutes: 7,
      },
      {
        slug: 'banh-xeo',
        category: 'Khai vị',
        name: 'Bánh xèo',
        priceVnd: 65_000,
        prepMinutes: 10,
      },
      {
        slug: 'com-ga',
        category: 'Món chính',
        name: 'Cơm gà',
        priceVnd: 65_000,
        prepMinutes: 12,
      },
      {
        slug: 'pho-bo',
        category: 'Món chính',
        name: 'Phở bò',
        priceVnd: 70_000,
        prepMinutes: 10,
      },
      {
        slug: 'bun-cha',
        category: 'Món chính',
        name: 'Bún chả',
        priceVnd: 65_000,
        prepMinutes: 10,
      },
      {
        slug: 'com-suon',
        category: 'Món chính',
        name: 'Cơm sườn',
        priceVnd: 70_000,
        prepMinutes: 12,
      },
      {
        slug: 'tra-da',
        category: 'Đồ uống',
        name: 'Trà đá',
        priceVnd: 5_000,
        prepMinutes: 1,
      },
      {
        slug: 'tra-chanh',
        category: 'Đồ uống',
        name: 'Trà chanh',
        priceVnd: 15_000,
        prepMinutes: 3,
      },
      {
        slug: 'nuoc-ngot',
        category: 'Đồ uống',
        name: 'Nước ngọt',
        priceVnd: 20_000,
        prepMinutes: 1,
      },
    ]
    const itemIds = new Map<string, string>()

    for (const item of itemSpecs) {
      const response = await http()
        .post('/menu/items')
        .set(ownerAuth)
        .send({
          categoryId: categoryIds.get(item.category),
          name: item.name,
          priceVnd: item.priceVnd,
          prepMinutes: item.prepMinutes,
        })

      expect(response.status).toBe(201)
      itemIds.set(item.slug, response.body.id as string)
    }

    const phoId = itemIds.get('pho-bo') as string
    const teaId = itemIds.get('tra-da') as string
    const optionResponse = await http()
      .post(`/menu/items/${phoId}/options`)
      .set(ownerAuth)
      .send({ name: 'Ít hành', isActive: true })
    expect(optionResponse.status).toBe(201)
    const optionId = optionResponse.body.id as string

    const tables: Array<{ id: string; qrToken: string; name: string }> = []

    for (let index = 1; index <= 10; index++) {
      const response = await http()
        .post('/tables')
        .set(ownerAuth)
        .send({ name: `Bàn ${index}`, capacity: index % 4 === 0 ? 2 : 4 })
      expect(response.status).toBe(201)
      tables.push(response.body as { id: string; qrToken: string; name: string })
    }

    expect(tables).toHaveLength(10)

    const tableThree = tables[2]
    const tablePreview = await http().get(`/guest/tables/${tableThree.qrToken}`)
    expect(tablePreview.status).toBe(200)

    const openSessionResponse = await http().post(`/guest/tables/${tableThree.qrToken}/tabs`).send({
      label: 'Khách mẫu',
    })
    expect(openSessionResponse.status).toBe(200)
    const sessionId = openSessionResponse.body.session.id as string
    const tabId = openSessionResponse.body.tab.id as string
    const guestToken = openSessionResponse.body.guestSessionToken as string
    const guestAuth = { Authorization: `Bearer ${guestToken}` }

    const kitchenRealtimeToken = await getRealtimeToken('/realtime/token', tenant.tokens.kitchen as string)
    const guestRealtimeToken = await getRealtimeToken(`/guest/tabs/${tabId}/realtime-token`, guestToken)
    const kitchenSocket = await createSocket(kitchenRealtimeToken)
    const guestSocket = await createSocket(guestRealtimeToken)

    const kitchenBatchEvent = waitForEvent<OrderBatchCreatedEventType>(kitchenSocket, orderRealtimeEvents.batchCreated)
    const guestBatchEvent = waitForEvent<OrderBatchCreatedEventType>(guestSocket, orderRealtimeEvents.batchCreated)
    const firstBatchResponse = await http()
      .post(`/guest/tabs/${tabId}/orders`)
      .set(guestAuth)
      .send({
        idempotencyKey: randomUUID(),
        items: [
          {
            menuItemId: phoId,
            quantity: 1,
            optionIds: [optionId],
            note: 'Ít hành',
          },
        ],
      })
    expect(firstBatchResponse.status).toBe(201)
    const firstBatchId = firstBatchResponse.body.id as string
    expect(await kitchenBatchEvent).toMatchObject({
      sessionId,
      tabId,
      batchId: firstBatchId,
    })
    expect(await guestBatchEvent).toMatchObject({
      sessionId,
      tabId,
      batchId: firstBatchId,
    })

    const secondBatchResponse = await http()
      .post(`/guest/tabs/${tabId}/orders`)
      .set(guestAuth)
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: teaId, quantity: 2 }],
      })
    expect(secondBatchResponse.status).toBe(201)

    const guestOrdersResponse = await http().get(`/guest/tabs/${tabId}/orders`).set(guestAuth)
    expect(guestOrdersResponse.status).toBe(200)
    expect(guestOrdersResponse.body.sessionId).toBe(sessionId)
    expect(guestOrdersResponse.body.tabId).toBe(tabId)
    expect(guestOrdersResponse.body.batches).toHaveLength(2)

    const orderedItems = [
      ...(firstBatchResponse.body.orderItems as Array<{ id: string; status: string; quantity: number }>),
      ...(secondBatchResponse.body.orderItems as Array<{ id: string; status: string; quantity: number }>),
    ]
    expect(orderedItems).toHaveLength(2)
    expect(orderedItems.every((item) => item.status === 'PENDING')).toBe(true)

    for (const item of orderedItems) {
      for (const status of ['ACCEPTED', 'PREPARING', 'READY']) {
        const response = await http().patch(`/kitchen/items/${item.id}/status`).set(kitchenAuth).send({ status })
        expect(response.status).toBe(200)
        expect(response.body.status).toBe(status)
      }
    }

    const kitchenQueueResponse = await http().get('/kitchen/queue').set(kitchenAuth)
    expect(kitchenQueueResponse.status).toBe(200)
    expect(kitchenQueueResponse.body.active).toHaveLength(0)
    expect((kitchenQueueResponse.body.ready as Array<{ id: string }>).map((item) => item.id).sort()).toEqual(
      orderedItems.map((item) => item.id).sort(),
    )

    for (const item of orderedItems) {
      const response = await http()
        .patch(`/orders/items/${item.id}/status`)
        .set(employeeAuth)
        .send({ status: 'SERVED' })
      expect(response.status).toBe(200)
      expect(response.body.status).toBe('SERVED')
    }

    const callStaffResponse = await http()
      .post(`/guest/tabs/${tabId}/service-requests`)
      .set(guestAuth)
      .send({ type: 'CALL_STAFF' })
    expect(callStaffResponse.status).toBe(200)
    const serviceRequestId = callStaffResponse.body.id as string

    const staffRequestsResponse = await http().get('/service-requests').set(employeeAuth)
    expect(staffRequestsResponse.status).toBe(200)
    expect(
      (staffRequestsResponse.body.requests as Array<{ id: string }>).some((request) => request.id === serviceRequestId),
    ).toBe(true)

    const acknowledgeResponse = await http()
      .patch(`/service-requests/${serviceRequestId}/status`)
      .set(employeeAuth)
      .send({ status: 'ACKNOWLEDGED' })
    expect(acknowledgeResponse.status).toBe(200)
    expect(acknowledgeResponse.body.status).toBe('ACKNOWLEDGED')

    const doneResponse = await http()
      .patch(`/service-requests/${serviceRequestId}/status`)
      .set(employeeAuth)
      .send({ status: 'DONE' })
    expect(doneResponse.status).toBe(200)
    expect(doneResponse.body.status).toBe('DONE')

    const billResponse = await http().get(`/tabs/${tabId}/bill`).set(employeeAuth)
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      tabId,
      sessionId,
      sessionStatus: 'OPEN',
      tabNumber: 1,
      tabLabel: 'Khách mẫu',
      tabStatus: 'OPEN',
      tableId: tableThree.id,
      tableName: 'Bàn 3',
      amountDueVnd: 80_000,
      itemCount: 3,
      unservedItemCount: 0,
    })

    const guestPaymentEvent = waitForEvent<PaymentConfirmedEventType>(guestSocket, paymentRealtimeEvents.confirmed)
    const guestClosedEvent = waitForEvent<SessionClosedEventType>(guestSocket, sessionRealtimeEvents.closed)
    const paymentResponse = await http().post(`/tabs/${tabId}/payment`).set(employeeAuth).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 80_000,
    })
    expect(paymentResponse.status).toBe(200)
    expect(paymentResponse.body).toMatchObject({
      tabId,
      sessionId,
      sessionStatus: 'CLOSED',
      tabStatus: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      amountDueVnd: 80_000,
      amountReceivedVnd: 80_000,
      payment: {
        tabId,
        sessionId,
        method: 'CASH',
        reconciliation: 'EXACT',
        reconciliationNote: null,
        amountDueVnd: 80_000,
        amountReceivedVnd: 80_000,
      },
    })
    expect(await guestPaymentEvent).toMatchObject({
      sessionId,
      tabId,
      method: 'CASH',
      amountDueVnd: 80_000,
      amountReceivedVnd: 80_000,
      reconciliation: 'EXACT',
    })
    expect(await guestClosedEvent).toMatchObject({
      sessionId,
      closeReason: 'PAYMENT_CONFIRMED',
    })

    const orderAfterCloseResponse = await http()
      .post(`/guest/tabs/${tabId}/orders`)
      .set(guestAuth)
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: phoId, quantity: 1 }],
      })
    expect(orderAfterCloseResponse.status).toBe(409)
    expect(orderAfterCloseResponse.body.message).toBe('Error.SessionClosed')

    const tablesAfterPaymentResponse = await http().get('/tables').set(employeeAuth)
    expect(tablesAfterPaymentResponse.status).toBe(200)
    const freedTable = (tablesAfterPaymentResponse.body.tables as Array<{ id: string; currentSession: unknown }>).find(
      (table) => table.id === tableThree.id,
    )
    expect(freedTable?.currentSession).toBeNull()

    const reportDate = toVietnamDate(paymentResponse.body.payment.confirmedAt as string)
    const reportResponse = await http()
      .get('/reports/overview')
      .query({ from: reportDate, to: reportDate })
      .set(ownerAuth)
    expect(reportResponse.status).toBe(200)
    expect(reportResponse.body.summary).toMatchObject({
      revenueVnd: 80_000,
      paidSessionCount: 1,
      closedSessionCount: 1,
      averageRevenuePerPaidSessionVnd: 80_000,
      openSessionCount: 0,
      pendingItemCount: 0,
    })
    expect(reportResponse.body.dailyRevenue).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          date: reportDate,
          revenueVnd: 80_000,
          paidSessionCount: 1,
        }),
      ]),
    )
    expect(reportResponse.body.reconciliation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          status: 'EXACT',
          sessionCount: 1,
          amountDueVnd: 80_000,
          amountReceivedVnd: 80_000,
        }),
      ]),
    )
    expect(reportResponse.body.topDishes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ menuItemId: phoId, quantity: 1 }),
        expect.objectContaining({ menuItemId: teaId, quantity: 2 }),
      ]),
    )
  })
})
