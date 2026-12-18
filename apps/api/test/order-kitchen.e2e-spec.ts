import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { io, type Socket } from 'socket.io-client'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(60_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run order/kitchen e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

interface OrderFixture {
  tableId: string
  qrToken: string
  categoryId: string
  itemId: string
  itemName: string
  itemPriceVnd: number
  prepMinutes: number
  optionId: string
  optionName: string
  secondItemId: string
  secondOptionId: string
  hiddenItemId: string
  soldOutItemId: string
  sessionId: string
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const waitForEvent = <T>(socket: Socket, event: string, timeoutMs = 3000) =>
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

describe('Order and kitchen HTTP, realtime (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  let baseUrl: string
  const fixtureRestaurantIds: string[] = []
  const fixtureUserIds: string[] = []
  const openSockets: Socket[] = []
  let tenantA: TenantFixture
  let tenantB: TenantFixture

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

  const createOrderFixture = async (tenant: TenantFixture) => {
    const table = await prisma.diningTable.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: `Bàn order ${randomUUID().slice(0, 6)}`,
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
      },
    })
    const category = await prisma.menuCategory.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: `Danh mục order ${randomUUID().slice(0, 6)}`,
      },
    })
    const item = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Phở bò đặc biệt',
        priceVnd: 70_000,
        prepMinutes: 10,
      },
    })
    const secondItem = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Trà đá',
        priceVnd: 5_000,
        prepMinutes: 1,
      },
    })
    const hiddenItem = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Món ẩn',
        priceVnd: 20_000,
        prepMinutes: 2,
        status: 'HIDDEN',
      },
    })
    const soldOutItem = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Món hết hàng',
        priceVnd: 20_000,
        prepMinutes: 2,
        status: 'SOLD_OUT',
      },
    })
    const option = await prisma.menuOption.create({
      data: {
        restaurantId: tenant.restaurantId,
        menuItemId: item.id,
        name: 'Ít hành',
        isActive: true,
        sortOrder: 0,
      },
    })
    const secondOption = await prisma.menuOption.create({
      data: {
        restaurantId: tenant.restaurantId,
        menuItemId: secondItem.id,
        name: 'Không đá',
        isActive: true,
        sortOrder: 0,
      },
    })

    const openSessionResponse = await http().post('/guest/sessions').send({
      qrToken: table.qrToken,
      guestDisplayName: 'Khách order E2E',
    })

    expect(openSessionResponse.status).toBe(200)

    return {
      tableId: table.id,
      qrToken: table.qrToken,
      categoryId: category.id,
      itemId: item.id,
      itemName: item.name,
      itemPriceVnd: item.priceVnd,
      prepMinutes: item.prepMinutes,
      optionId: option.id,
      optionName: option.name,
      secondItemId: secondItem.id,
      secondOptionId: secondOption.id,
      hiddenItemId: hiddenItem.id,
      soldOutItemId: soldOutItem.id,
      sessionId: openSessionResponse.body.id as string,
    } satisfies OrderFixture
  }

  const createBatch = async (
    fixture: OrderFixture,
    overrides: Partial<{ idempotencyKey: string; items: Record<string, unknown>[] }> = {},
  ) => {
    return http()
      .post(`/guest/sessions/${fixture.sessionId}/orders`)
      .send({
        idempotencyKey: overrides.idempotencyKey ?? randomUUID(),
        items: overrides.items ?? [
          {
            menuItemId: fixture.itemId,
            quantity: 2,
            optionIds: [fixture.optionId],
            note: '  Không hành lá  ',
          },
        ],
      })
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

  const getRealtimeToken = async (path: string, token?: string) => {
    const response = token
      ? await http()
          .post(path)
          .set({ Authorization: `Bearer ${token}` })
      : await http().post(path)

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
    tenantA = await createTenantFixture('m3-e2e-a')
    tenantB = await createTenantFixture('m3-e2e-b')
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
        await prisma.session.deleteMany({ where })
        await prisma.menuOption.deleteMany({ where })
        await prisma.menuItem.deleteMany({ where })
        await prisma.menuCategory.deleteMany({ where })
        await prisma.diningTable.deleteMany({ where })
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

  it('creates batches with snapshots and idempotency, and blocks unavailable items or options', async () => {
    const fixture = await createOrderFixture(tenantA)
    const idempotencyKey = randomUUID()
    const beforeSubmit = Date.now()
    const firstResponse = await createBatch(fixture, { idempotencyKey })

    expect(firstResponse.status).toBe(201)
    expect(firstResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      createdByMembershipId: null,
      createdByName: null,
      orderItems: [
        {
          menuItemId: fixture.itemId,
          nameSnapshot: fixture.itemName,
          unitPriceVnd: fixture.itemPriceVnd,
          quantity: 2,
          note: 'Không hành lá',
          status: 'PENDING',
          prepMinutes: fixture.prepMinutes,
          isRushed: false,
          options: [
            expect.objectContaining({
              optionId: fixture.optionId,
              optionNameSnapshot: fixture.optionName,
            }),
          ],
          statusHistory: [
            expect.objectContaining({
              fromStatus: null,
              toStatus: 'PENDING',
              actorType: 'GUEST',
              note: null,
            }),
          ],
        },
      ],
    })

    const item = firstResponse.body.orderItems[0] as {
      id: string
      dueAt: string
      createdAt: string
    }
    const expectedDueAt = new Date(new Date(item.createdAt).getTime() + (fixture.prepMinutes + 5) * 60_000).getTime()

    expect(new Date(item.dueAt).getTime()).toBe(expectedDueAt)
    expect(new Date(item.createdAt).getTime()).toBeGreaterThanOrEqual(beforeSubmit - 1000)

    const replayResponse = await createBatch(fixture, { idempotencyKey })

    expect(replayResponse.status).toBe(201)
    expect(replayResponse.body.id).toBe(firstResponse.body.id)
    expect(
      await prisma.orderBatch.count({
        where: {
          sessionId: fixture.sessionId,
        },
      }),
    ).toBe(1)

    const concurrentKey = randomUUID()
    const concurrentResponses = await Promise.all([
      createBatch(fixture, { idempotencyKey: concurrentKey }),
      createBatch(fixture, { idempotencyKey: concurrentKey }),
    ])

    expect(concurrentResponses.map((response) => response.status)).toEqual([201, 201])
    expect(concurrentResponses[0].body.id).toBe(concurrentResponses[1].body.id)

    const soldOutResponse = await createBatch(fixture, {
      items: [
        {
          menuItemId: fixture.soldOutItemId,
          quantity: 1,
        },
      ],
    })

    expect(soldOutResponse.status).toBe(409)
    expect(soldOutResponse.body.message).toBe('Error.MenuItemUnavailable')

    const hiddenResponse = await createBatch(fixture, {
      items: [
        {
          menuItemId: fixture.hiddenItemId,
          quantity: 1,
        },
      ],
    })

    expect(hiddenResponse.status).toBe(409)
    expect(hiddenResponse.body.message).toBe('Error.MenuItemUnavailable')

    const wrongOptionResponse = await createBatch(fixture, {
      items: [
        {
          menuItemId: fixture.itemId,
          quantity: 1,
          optionIds: [fixture.secondOptionId],
        },
      ],
    })

    expect(wrongOptionResponse.status).toBe(422)
    expect(wrongOptionResponse.body.message).toBe('Error.MenuOptionUnavailable')

    const ordersResponse = await http().get(`/guest/sessions/${fixture.sessionId}/orders`)

    expect(ordersResponse.status).toBe(200)
    expect(ordersResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      batches: expect.arrayContaining([
        expect.objectContaining({
          id: firstResponse.body.id,
        }),
      ]),
    })
  })

  it('enforces the item state machine, role boundaries and concurrent accept', async () => {
    const fixture = await createOrderFixture(tenantA)
    const createdResponse = await createBatch(fixture, {
      items: [
        {
          menuItemId: fixture.itemId,
          quantity: 1,
          optionIds: [fixture.optionId],
        },
        {
          menuItemId: fixture.secondItemId,
          quantity: 1,
        },
      ],
    })
    const [firstItem, secondItem] = createdResponse.body.orderItems as Array<{ id: string }>

    const employeeCancelWithoutReason = await http()
      .patch(`/orders/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'CANCELLED' })

    expect(employeeCancelWithoutReason.status).toBe(422)
    expect(employeeCancelWithoutReason.body.message).toBe('Error.OrderItemReasonRequired')

    const kitchenQueueForEmployee = await http().get('/kitchen/queue').set(auth(tenantA, 'employee'))
    expect(kitchenQueueForEmployee.status).toBe(403)

    const staffOrdersForKitchen = await http().get('/orders').set(auth(tenantA, 'kitchen'))
    expect(staffOrdersForKitchen.status).toBe(403)

    const kitchenStaffCancel = await http()
      .patch(`/orders/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'CANCELLED', note: 'Không có quyền' })
    expect(kitchenStaffCancel.status).toBe(403)

    const concurrentAccept = await Promise.all([
      http().patch(`/kitchen/items/${firstItem.id}/status`).set(auth(tenantA, 'kitchen')).send({ status: 'ACCEPTED' }),
      http().patch(`/kitchen/items/${firstItem.id}/status`).set(auth(tenantA, 'owner')).send({ status: 'ACCEPTED' }),
    ])

    expect(concurrentAccept.map((response) => response.status).sort()).toEqual([200, 409])
    expect(concurrentAccept.find((response) => response.status === 409)?.body.message).toBe(
      'Error.OrderItemStatusConflict',
    )
    expect(
      await prisma.orderItemStatusHistory.count({
        where: {
          orderItemId: firstItem.id,
          toStatus: 'ACCEPTED',
        },
      }),
    ).toBe(1)

    const guestCancelAccepted = await http().post(
      `/guest/sessions/${fixture.sessionId}/order-items/${firstItem.id}/cancel`,
    )
    expect(guestCancelAccepted.status).toBe(409)
    expect(guestCancelAccepted.body.message).toBe('Error.OrderItemStatusConflict')

    const startResponse = await http()
      .patch(`/kitchen/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'PREPARING' })
    expect(startResponse.status).toBe(200)
    expect(startResponse.body.status).toBe('PREPARING')

    const rejectPreparing = await http()
      .patch(`/kitchen/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'REJECTED', note: 'Hết hàng' })
    expect(rejectPreparing.status).toBe(409)

    const readyResponse = await http()
      .patch(`/kitchen/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'READY' })
    expect(readyResponse.status).toBe(200)
    expect(readyResponse.body.status).toBe('READY')

    const servedByKitchen = await http()
      .patch(`/kitchen/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'SERVED', note: 'Không thuộc quyền bếp' })
    expect(servedByKitchen.status).toBe(422)

    const servedByEmployee = await http()
      .patch(`/orders/items/${firstItem.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'SERVED' })
    expect(servedByEmployee.status).toBe(200)
    expect(servedByEmployee.body.status).toBe('SERVED')
    expect(servedByEmployee.body.statusHistory.at(-1)).toMatchObject({
      fromStatus: 'READY',
      toStatus: 'SERVED',
      actorType: 'EMPLOYEE',
    })

    const cancelPendingByGuest = await http().post(
      `/guest/sessions/${fixture.sessionId}/order-items/${secondItem.id}/cancel`,
    )
    expect(cancelPendingByGuest.status).toBe(200)
    expect(cancelPendingByGuest.body.status).toBe('CANCELLED')
    expect(cancelPendingByGuest.body.statusHistory.at(-1)).toMatchObject({
      actorType: 'GUEST',
      note: null,
    })

    const secondFixture = await createOrderFixture(tenantA)
    const rejectFixture = await createBatch(secondFixture)
    const rejectItemId = rejectFixture.body.orderItems[0].id as string
    const rejectWithoutReason = await http()
      .patch(`/kitchen/items/${rejectItemId}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'REJECTED' })
    expect(rejectWithoutReason.status).toBe(422)

    const rejectWithReason = await http()
      .patch(`/kitchen/items/${rejectItemId}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'REJECTED', note: 'Hết nguyên liệu' })
    expect(rejectWithReason.status).toBe(200)
    expect(rejectWithReason.body.status).toBe('REJECTED')

    const queueResponse = await http().get('/kitchen/queue').set(auth(tenantA, 'kitchen'))
    expect(queueResponse.status).toBe(200)
    expect(queueResponse.body).toMatchObject({
      active: expect.any(Array),
      ready: expect.any(Array),
      recentlyDone: expect.any(Array),
    })
    expect((queueResponse.body.ready as Array<{ id: string }>).some((item) => item.id === secondItem.id)).toBe(false)
  })

  it('emits realtime events only to the matching tenant and session rooms', async () => {
    const fixtureA = await createOrderFixture(tenantA)
    const fixtureB = await createOrderFixture(tenantB)
    const guestTokenA = await getRealtimeToken(`/guest/sessions/${fixtureA.sessionId}/realtime-token`)
    const guestTokenB = await getRealtimeToken(`/guest/sessions/${fixtureB.sessionId}/realtime-token`)
    const staffTokenA = await getRealtimeToken('/realtime/token', tenantA.tokens.employee)
    const staffTokenB = await getRealtimeToken('/realtime/token', tenantB.tokens.employee)
    const kitchenTokenA = await getRealtimeToken('/realtime/token', tenantA.tokens.kitchen)
    const kitchenTokenB = await getRealtimeToken('/realtime/token', tenantB.tokens.kitchen)

    const [guestA, guestB, staffA, staffB, kitchenA, kitchenB] = await Promise.all([
      createSocket(guestTokenA),
      createSocket(guestTokenB),
      createSocket(staffTokenA),
      createSocket(staffTokenB),
      createSocket(kitchenTokenA),
      createSocket(kitchenTokenB),
    ])

    const foreignEvents = { count: 0 }
    const markForeign = () => {
      foreignEvents.count += 1
    }

    guestB.on('order.batch.created', markForeign)
    staffB.on('order.batch.created', markForeign)
    kitchenB.on('order.batch.created', markForeign)
    guestB.on('order.item.status_changed', markForeign)
    staffB.on('order.item.status_changed', markForeign)
    kitchenB.on('order.item.status_changed', markForeign)

    const guestBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(guestA, 'order.batch.created')
    const staffBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(staffA, 'order.batch.created')
    const kitchenBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(kitchenA, 'order.batch.created')

    const createdResponse = await createBatch(fixtureA)

    expect(createdResponse.status).toBe(201)
    const batchId = createdResponse.body.id as string
    const itemId = createdResponse.body.orderItems[0].id as string

    const [guestBatch, staffBatch, kitchenBatch] = await Promise.all([
      guestBatchEvent,
      staffBatchEvent,
      kitchenBatchEvent,
    ])

    expect(guestBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
    })
    expect(staffBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
    })
    expect(kitchenBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
    })

    const guestStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(guestA, 'order.item.status_changed')
    const staffStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(staffA, 'order.item.status_changed')
    const kitchenStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(kitchenA, 'order.item.status_changed')

    const acceptResponse = await http()
      .patch(`/kitchen/items/${itemId}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'ACCEPTED' })

    expect(acceptResponse.status).toBe(200)

    const [guestStatus, staffStatus, kitchenStatus] = await Promise.all([
      guestStatusEvent,
      staffStatusEvent,
      kitchenStatusEvent,
    ])

    expect(guestStatus).toMatchObject({
      itemId,
      toStatus: 'ACCEPTED',
    })
    expect(staffStatus).toMatchObject({
      itemId,
      toStatus: 'ACCEPTED',
    })
    expect(kitchenStatus).toMatchObject({
      itemId,
      toStatus: 'ACCEPTED',
    })

    await wait(250)
    expect(foreignEvents.count).toBe(0)

    const unauthorizedSocket = io(baseUrl, {
      auth: {
        token: 'invalid-token',
      },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    })
    openSockets.push(unauthorizedSocket)

    const unauthorizedError = await new Promise<Error>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Expected connect_error')), 3000)

      unauthorizedSocket.once('connect_error', (error) => {
        clearTimeout(timer)
        resolve(error)
      })
      unauthorizedSocket.once('connect', () => {
        clearTimeout(timer)
        reject(new Error('Unauthorized socket connected unexpectedly'))
      })
    })

    expect(unauthorizedError.message).toBeTruthy()

    const guestBOrders = await http().get(`/guest/sessions/${fixtureB.sessionId}/orders`)
    expect(guestBOrders.status).toBe(200)
    expect(guestBOrders.body.batches).toHaveLength(0)
  })
})
