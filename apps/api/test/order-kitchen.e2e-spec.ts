import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { io, type Socket } from 'socket.io-client'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'
import { TokenService } from '../src/shared/services/token.service'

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
  tabId: string
  guestToken: string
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
  let tokenService: TokenService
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

    const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({
      label: 'Khách order E2E',
    })

    expect(openResponse.status).toBe(200)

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
      sessionId: openResponse.body.session.id as string,
      tabId: openResponse.body.tab.id as string,
      guestToken: openResponse.body.guestSessionToken as string,
    } satisfies OrderFixture
  }

  const guestAuth = (fixture: OrderFixture) => ({
    Authorization: `Bearer ${fixture.guestToken}`,
  })

  const createBatch = async (
    fixture: OrderFixture,
    overrides: Partial<{ idempotencyKey: string; items: Record<string, unknown>[] }> = {},
  ) => {
    return http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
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
    tokenService = app.get(TokenService)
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
    const missingGuestCredential = await http().get(`/guest/tabs/${fixture.tabId}/orders`)
    expect(missingGuestCredential.status).toBe(401)
    expect(missingGuestCredential.body.message).toBe('Error.MissingGuestSessionToken')

    const staffCredentialRejected = await http()
      .get(`/guest/tabs/${fixture.tabId}/orders`)
      .set(auth(tenantA, 'kitchen'))
    expect(staffCredentialRejected.status).toBe(401)
    expect(staffCredentialRejected.body.message).toBe('Error.InvalidGuestSessionToken')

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
          tabId: fixture.tabId,
          tab: expect.objectContaining({
            id: fixture.tabId,
            number: 1,
            label: 'Khách order E2E',
            status: 'OPEN',
          }),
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

    const ordersResponse = await http().get(`/guest/tabs/${fixture.tabId}/orders`).set(guestAuth(fixture))

    expect(ordersResponse.status).toBe(200)
    expect(ordersResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      batches: expect.arrayContaining([
        expect.objectContaining({
          id: firstResponse.body.id,
        }),
      ]),
    })

    const sessionResponse = await http().get(`/guest/tabs/${fixture.tabId}`).set(guestAuth(fixture))
    expect(sessionResponse.status).toBe(200)
    expect(sessionResponse.body.tab.unpaidItemCount).toBe(4)
    expect(sessionResponse.body.session.id).toBe(fixture.sessionId)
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

    const guestCancelAccepted = await http()
      .post(`/guest/tabs/${fixture.tabId}/order-items/${firstItem.id}/cancel`)
      .set(guestAuth(fixture))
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

    const cancelPendingByGuest = await http()
      .post(`/guest/tabs/${fixture.tabId}/order-items/${secondItem.id}/cancel`)
      .set(guestAuth(fixture))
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

    const kitchenStatsResponse = await http().get('/kitchen/stats').set(auth(tenantA, 'kitchen'))
    expect(kitchenStatsResponse.status).toBe(200)
    expect(kitchenStatsResponse.body).toMatchObject({
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      completedCount: expect.any(Number),
      onTimeCount: expect.any(Number),
      averagePrepMinutes: expect.any(Number),
      onTimeRatePct: expect.any(Number),
    })
    expect(kitchenStatsResponse.body.completedCount).toBeGreaterThanOrEqual(1)
    expect(kitchenStatsResponse.body.onTimeCount).toBeGreaterThanOrEqual(1)
    expect(kitchenStatsResponse.body.onTimeRatePct).toBeLessThanOrEqual(100)
    expect(kitchenStatsResponse.body.averagePrepMinutes).toBeGreaterThanOrEqual(0)

    const kitchenStatsForEmployee = await http().get('/kitchen/stats').set(auth(tenantA, 'employee'))
    expect(kitchenStatsForEmployee.status).toBe(403)

    const kitchenStatsForOwner = await http().get('/kitchen/stats').set(auth(tenantA, 'owner'))
    expect(kitchenStatsForOwner.status).toBe(200)

    const emptyKitchenStats = await http().get('/kitchen/stats').set(auth(tenantB, 'kitchen'))
    expect(emptyKitchenStats.status).toBe(200)
    expect(emptyKitchenStats.body).toMatchObject({
      completedCount: 0,
      onTimeCount: 0,
      averagePrepMinutes: null,
      onTimeRatePct: null,
    })
  })

  it('emits realtime events only to the matching tenant and session rooms', async () => {
    const fixtureA = await createOrderFixture(tenantA)
    const fixtureB = await createOrderFixture(tenantB)
    const crossSessionGuestOrders = await http().get(`/guest/tabs/${fixtureA.tabId}/orders`).set(guestAuth(fixtureB))
    expect(crossSessionGuestOrders.status).toBe(401)
    expect(crossSessionGuestOrders.body.message).toBe('Error.InvalidGuestSessionToken')

    const missingGuestRealtimeCredential = await http().post(`/guest/tabs/${fixtureA.tabId}/realtime-token`)
    expect(missingGuestRealtimeCredential.status).toBe(401)
    expect(missingGuestRealtimeCredential.body.message).toBe('Error.MissingGuestSessionToken')

    const guestTokenA = await getRealtimeToken(`/guest/tabs/${fixtureA.tabId}/realtime-token`, fixtureA.guestToken)
    const guestTokenB = await getRealtimeToken(`/guest/tabs/${fixtureB.tabId}/realtime-token`, fixtureB.guestToken)
    const staffTokenA = await getRealtimeToken('/realtime/token', tenantA.tokens.employee)
    const staffTokenB = await getRealtimeToken('/realtime/token', tenantB.tokens.employee)
    const kitchenTokenA = await getRealtimeToken('/realtime/token', tenantA.tokens.kitchen)
    const kitchenTokenB = await getRealtimeToken('/realtime/token', tenantB.tokens.kitchen)
    const ownerTokenA = await getRealtimeToken('/realtime/token', tenantA.tokens.owner)
    const ownerTokenB = await getRealtimeToken('/realtime/token', tenantB.tokens.owner)

    const [guestA, guestB, staffA, staffB, kitchenA, kitchenB, ownerA, ownerB] = await Promise.all([
      createSocket(guestTokenA),
      createSocket(guestTokenB),
      createSocket(staffTokenA),
      createSocket(staffTokenB),
      createSocket(kitchenTokenA),
      createSocket(kitchenTokenB),
      createSocket(ownerTokenA),
      createSocket(ownerTokenB),
    ])

    const foreignEvents = { count: 0 }
    const markForeign = () => {
      foreignEvents.count += 1
    }

    guestB.on('order.batch.created', markForeign)
    staffB.on('order.batch.created', markForeign)
    kitchenB.on('order.batch.created', markForeign)
    ownerB.on('order.batch.created', markForeign)
    guestB.on('order.item.status_changed', markForeign)
    staffB.on('order.item.status_changed', markForeign)
    kitchenB.on('order.item.status_changed', markForeign)
    ownerB.on('order.item.status_changed', markForeign)

    const ownerEventCounts = { batchCreated: 0, statusChanged: 0 }
    ownerA.on('order.batch.created', () => {
      ownerEventCounts.batchCreated += 1
    })
    ownerA.on('order.item.status_changed', () => {
      ownerEventCounts.statusChanged += 1
    })

    const guestBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(guestA, 'order.batch.created')
    const staffBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(staffA, 'order.batch.created')
    const kitchenBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(kitchenA, 'order.batch.created')
    const ownerBatchEvent = waitForEvent<{ batchId: string; sessionId: string }>(ownerA, 'order.batch.created')

    const createdResponse = await createBatch(fixtureA)

    expect(createdResponse.status).toBe(201)
    const batchId = createdResponse.body.id as string
    const itemId = createdResponse.body.orderItems[0].id as string

    const [guestBatch, staffBatch, kitchenBatch, ownerBatch] = await Promise.all([
      guestBatchEvent,
      staffBatchEvent,
      kitchenBatchEvent,
      ownerBatchEvent,
    ])

    expect(guestBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
      tabId: fixtureA.tabId,
    })
    expect(staffBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
      tabId: fixtureA.tabId,
    })
    expect(kitchenBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
      tabId: fixtureA.tabId,
    })
    expect(ownerBatch).toMatchObject({
      batchId,
      sessionId: fixtureA.sessionId,
      tabId: fixtureA.tabId,
    })

    const guestStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(guestA, 'order.item.status_changed')
    const staffStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(staffA, 'order.item.status_changed')
    const kitchenStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(kitchenA, 'order.item.status_changed')
    const ownerStatusEvent = waitForEvent<{ itemId: string; toStatus: string }>(ownerA, 'order.item.status_changed')

    const acceptResponse = await http()
      .patch(`/kitchen/items/${itemId}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'ACCEPTED' })

    expect(acceptResponse.status).toBe(200)

    const [guestStatus, staffStatus, kitchenStatus, ownerStatus] = await Promise.all([
      guestStatusEvent,
      staffStatusEvent,
      kitchenStatusEvent,
      ownerStatusEvent,
    ])

    expect(guestStatus).toMatchObject({
      itemId,
      tabId: fixtureA.tabId,
      toStatus: 'ACCEPTED',
    })
    expect(staffStatus).toMatchObject({
      itemId,
      tabId: fixtureA.tabId,
      toStatus: 'ACCEPTED',
    })
    expect(kitchenStatus).toMatchObject({
      itemId,
      tabId: fixtureA.tabId,
      toStatus: 'ACCEPTED',
    })
    expect(ownerStatus).toMatchObject({
      itemId,
      tabId: fixtureA.tabId,
      toStatus: 'ACCEPTED',
    })

    await wait(250)
    expect(foreignEvents.count).toBe(0)
    expect(ownerEventCounts).toEqual({ batchCreated: 1, statusChanged: 1 })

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

    const guestBOrders = await http().get(`/guest/tabs/${fixtureB.tabId}/orders`).set(guestAuth(fixtureB))
    expect(guestBOrders.status).toBe(200)
    expect(guestBOrders.body.batches).toHaveLength(0)
  })

  it('isolates orders between tabs and lets staff move items and batches with history', async () => {
    const fixture = await createOrderFixture(tenantA)
    const secondTabResponse = await http().post(`/guest/tables/${fixture.qrToken}/tabs`).send({
      label: 'Nhóm thứ hai',
    })
    expect(secondTabResponse.status).toBe(200)
    expect(secondTabResponse.body.session.id).toBe(fixture.sessionId)

    const secondTabId = secondTabResponse.body.tab.id as string
    const secondGuestToken = secondTabResponse.body.guestSessionToken as string
    const secondGuestAuth = { Authorization: `Bearer ${secondGuestToken}` }

    const firstBatch = await createBatch(fixture)
    expect(firstBatch.status).toBe(201)
    const itemId = firstBatch.body.orderItems[0].id as string

    const crossTabTokenRead = await http().get(`/guest/tabs/${secondTabId}/orders`).set(guestAuth(fixture))
    expect(crossTabTokenRead.status).toBe(401)
    expect(crossTabTokenRead.body.message).toBe('Error.InvalidGuestSessionToken')

    const secondTabOrders = await http().get(`/guest/tabs/${secondTabId}/orders`).set(secondGuestAuth)
    expect(secondTabOrders.status).toBe(200)
    expect(secondTabOrders.body.batches).toHaveLength(0)

    const crossTabCancel = await http()
      .post(`/guest/tabs/${secondTabId}/order-items/${itemId}/cancel`)
      .set(secondGuestAuth)
    expect(crossTabCancel.status).toBe(404)
    expect(crossTabCancel.body.message).toBe('Error.OrderItemNotFound')

    const moveItemResponse = await http()
      .post(`/tabs/${fixture.tabId}/items/move`)
      .set(auth(tenantA, 'employee'))
      .send({ targetTabId: secondTabId, itemIds: [itemId] })
    expect(moveItemResponse.status).toBe(200)
    expect(moveItemResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      sourceTabId: fixture.tabId,
      targetTabId: secondTabId,
      movedCount: 1,
      movedItemIds: [itemId],
    })

    const movedItem = await prisma.orderItem.findUniqueOrThrow({ where: { id: itemId } })
    expect(movedItem.tabId).toBe(secondTabId)
    const moveHistory = await prisma.orderItemTabMove.findFirstOrThrow({
      where: { orderItemId: itemId },
    })
    expect(moveHistory).toMatchObject({
      fromTabId: fixture.tabId,
      toTabId: secondTabId,
      movedByMembershipId: tenantA.membershipIds.employee,
    })

    const secondBatch = await createBatch(fixture, {
      items: [{ menuItemId: fixture.secondItemId, quantity: 1 }],
    })
    expect(secondBatch.status).toBe(201)
    const batchMoveResponse = await http()
      .post(`/tabs/${fixture.tabId}/items/move`)
      .set(auth(tenantA, 'owner'))
      .send({ targetTabId: secondTabId, batchId: secondBatch.body.id as string })
    expect(batchMoveResponse.status).toBe(200)
    expect(batchMoveResponse.body.movedCount).toBe(1)

    const kitchenQueue = await http().get('/kitchen/queue').set(auth(tenantA, 'kitchen'))
    expect(kitchenQueue.status).toBe(200)
    const queuedItem = [...kitchenQueue.body.active, ...kitchenQueue.body.ready].find(
      (item: { id: string }) => item.id === itemId,
    ) as { tab: { id: string; label: string } } | undefined
    expect(queuedItem?.tab).toMatchObject({ id: secondTabId, label: 'Nhóm thứ hai' })

    const sourceOrders = await http().get(`/guest/tabs/${fixture.tabId}/orders`).set(guestAuth(fixture))
    expect(sourceOrders.status).toBe(200)
    expect(sourceOrders.body.batches).toHaveLength(0)

    const targetOrders = await http().get(`/guest/tabs/${secondTabId}/orders`).set(secondGuestAuth)
    expect(targetOrders.status).toBe(200)
    expect(targetOrders.body.batches).toHaveLength(2)

    const sameTabMove = await http()
      .post(`/tabs/${secondTabId}/items/move`)
      .set(auth(tenantA, 'employee'))
      .send({ targetTabId: secondTabId, itemIds: [itemId] })
    expect(sameTabMove.status).toBe(409)
    expect(sameTabMove.body.message).toBe('Error.SameBillTab')

    const kitchenMove = await http()
      .post(`/tabs/${fixture.tabId}/items/move`)
      .set(auth(tenantA, 'kitchen'))
      .send({ targetTabId: secondTabId, itemIds: [itemId] })
    expect(kitchenMove.status).toBe(403)
  })

  it('disconnects realtime sockets when the token expires and accepts a fresh token afterwards', async () => {
    const shortLivedToken = tokenService.signRealtimeToken(
      {
        role: 'KITCHEN',
        restaurantId: tenantA.restaurantId,
        membershipId: tenantA.membershipIds.kitchen,
      },
      2,
    ).token
    const socket = await createSocket(shortLivedToken)
    const disconnectReason = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Expected server disconnect after token expiry')), 5000)

      socket.once('disconnect', (reason) => {
        clearTimeout(timer)
        resolve(reason)
      })
    })

    expect(disconnectReason).toBe('io server disconnect')

    const freshTokenResponse = await http().post('/realtime/token').set(auth(tenantA, 'kitchen'))
    expect(freshTokenResponse.status).toBe(200)

    const reconnectedSocket = await createSocket(freshTokenResponse.body.token as string)
    expect(reconnectedSocket.connected).toBe(true)
    reconnectedSocket.disconnect()
  })

  it('rejects realtime tokens when the membership changed, is inactive, or the restaurant is suspended', async () => {
    try {
      await prisma.membership.update({
        where: { id: tenantA.membershipIds.employee },
        data: { status: 'INACTIVE' },
      })

      const inactiveResponse = await http().post('/realtime/token').set(auth(tenantA, 'employee'))
      expect(inactiveResponse.status).toBe(403)
      expect(inactiveResponse.body.message).toBe('Error.InactiveMembership')

      await prisma.membership.update({
        where: { id: tenantA.membershipIds.employee },
        data: { status: 'ACTIVE', role: 'KITCHEN' },
      })

      const changedRoleResponse = await http().post('/realtime/token').set(auth(tenantA, 'employee'))
      expect(changedRoleResponse.status).toBe(403)
      expect(changedRoleResponse.body.message).toBe('Error.InactiveMembership')

      await prisma.membership.update({
        where: { id: tenantA.membershipIds.employee },
        data: { role: 'EMPLOYEE' },
      })
      await prisma.restaurant.update({
        where: { id: tenantA.restaurantId },
        data: { status: 'SUSPENDED' },
      })

      const suspendedResponse = await http().post('/realtime/token').set(auth(tenantA, 'owner'))
      expect(suspendedResponse.status).toBe(403)
      expect(suspendedResponse.body.message).toBe('Error.RestaurantSuspended')
    } finally {
      await prisma.membership.update({
        where: { id: tenantA.membershipIds.employee },
        data: { status: 'ACTIVE', role: 'EMPLOYEE' },
      })
      await prisma.restaurant.update({
        where: { id: tenantA.restaurantId },
        data: { status: 'ACTIVE' },
      })
    }
  })
})
