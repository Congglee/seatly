import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { io, type Socket } from 'socket.io-client'
import request from 'supertest'
import { App } from 'supertest/types'
import {
  paymentQrRealtimeEvents,
  paymentRealtimeEvents,
  sessionRealtimeEvents,
  type PaymentConfirmedEventType,
  type PaymentQrChangedEventType,
  type SessionClosedEventType,
} from '@seatly/shared'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(60_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run checkout e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

interface CheckoutFixture {
  tableId: string
  tableName: string
  qrToken: string
  sessionId: string
  guestToken: string
  menuItemId: string
  itemIds: string[]
  optionId: string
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

describe('Checkout, bills, and payments HTTP/realtime (e2e)', () => {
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

  const createCheckoutFixture = async (tenant: TenantFixture): Promise<CheckoutFixture> => {
    const tableName = `Bàn checkout ${randomUUID().slice(0, 6)}`
    const table = await prisma.diningTable.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: tableName,
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
      },
    })
    const category = await prisma.menuCategory.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: `Danh mục checkout ${randomUUID().slice(0, 6)}`,
      },
    })
    const pho = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Phở bò checkout',
        priceVnd: 70_000,
        prepMinutes: 10,
      },
    })
    const tea = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: 'Trà đá checkout',
        priceVnd: 5_000,
        prepMinutes: 1,
      },
    })
    const option = await prisma.menuOption.create({
      data: {
        restaurantId: tenant.restaurantId,
        menuItemId: pho.id,
        name: 'Ít hành',
        isActive: true,
        sortOrder: 0,
      },
    })

    const openSessionResponse = await http().post('/guest/sessions').send({
      qrToken: table.qrToken,
      guestDisplayName: 'Khách checkout E2E',
    })
    expect(openSessionResponse.status).toBe(200)

    const sessionId = openSessionResponse.body.id as string
    const guestToken = openSessionResponse.body.guestSessionToken as string

    const orderResponse = await http()
      .post(`/guest/sessions/${sessionId}/orders`)
      .set({ Authorization: `Bearer ${guestToken}` })
      .send({
        idempotencyKey: randomUUID(),
        items: [
          {
            menuItemId: pho.id,
            quantity: 2,
            optionIds: [option.id],
          },
          {
            menuItemId: tea.id,
            quantity: 1,
          },
        ],
      })

    expect(orderResponse.status).toBe(201)

    return {
      tableId: table.id,
      tableName,
      qrToken: table.qrToken,
      sessionId,
      guestToken,
      menuItemId: pho.id,
      itemIds: orderResponse.body.orderItems.map((item: { id: string }) => item.id),
      optionId: option.id,
    }
  }

  const guestAuth = (fixture: CheckoutFixture) => ({
    Authorization: `Bearer ${fixture.guestToken}`,
  })

  const getBillVersion = async (fixture: CheckoutFixture, tenant: TenantFixture) => {
    const response = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenant, 'owner'))
    expect(response.status).toBe(200)
    return response.body.billVersion as string
  }

  const createServiceRequest = (fixture: CheckoutFixture, type: 'CALL_STAFF' | 'REQUEST_BILL') => {
    return http().post(`/guest/sessions/${fixture.sessionId}/service-requests`).set(guestAuth(fixture)).send({ type })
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
    tenantA = await createTenantFixture('checkout-e2e-a')
    tenantB = await createTenantFixture('checkout-e2e-b')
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

        await prisma.paymentQr.deleteMany({ where })
        await prisma.payment.deleteMany({ where })
        await prisma.serviceRequest.deleteMany({ where })
        await prisma.restaurantPaymentAccount.deleteMany({ where })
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

  it('returns the bill and confirms an exact cash payment, closing the session and freeing the table', async () => {
    const fixture = await createCheckoutFixture(tenantA)

    await prisma.orderItem.update({
      where: {
        id: fixture.itemIds[1],
      },
      data: {
        status: 'SERVED',
      },
    })

    const billResponse = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenantA, 'employee'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      tableId: fixture.tableId,
      tableName: fixture.tableName,
      status: 'OPEN',
      amountDueVnd: 145_000,
      itemCount: 3,
      unservedItemCount: 2,
    })
    expect(billResponse.body.items).toHaveLength(2)
    expect(
      billResponse.body.items.find((item: { nameSnapshot: string }) => item.nameSnapshot === 'Phở bò checkout'),
    ).toMatchObject({
      nameSnapshot: 'Phở bò checkout',
      unitPriceVnd: 70_000,
      quantity: 2,
      lineTotalVnd: 140_000,
      isUnserved: true,
    })
    expect(
      billResponse.body.items.find((item: { nameSnapshot: string }) => item.nameSnapshot === 'Trà đá checkout'),
    ).toMatchObject({
      nameSnapshot: 'Trà đá checkout',
      quantity: 1,
      lineTotalVnd: 5_000,
      isUnserved: false,
    })

    const kitchenBillResponse = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenantA, 'kitchen'))
    expect(kitchenBillResponse.status).toBe(403)

    const foreignBillResponse = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenantB, 'owner'))
    expect(foreignBillResponse.status).toBe(404)
    expect(foreignBillResponse.body.message).toBe('Error.SessionNotFound')

    const callStaffResponse = await createServiceRequest(fixture, 'CALL_STAFF')
    expect(callStaffResponse.status).toBe(200)
    const billRequestResponse = await createServiceRequest(fixture, 'REQUEST_BILL')
    expect(billRequestResponse.status).toBe(200)

    const acknowledgeResponse = await http()
      .patch(`/service-requests/${billRequestResponse.body.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(acknowledgeResponse.status).toBe(200)

    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 145_000,
      })
    expect(paymentResponse.status).toBe(200)
    expect(paymentResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      status: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      closedByName: 'checkout-e2e-a employee',
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      payment: {
        sessionId: fixture.sessionId,
        method: 'CASH',
        amountDueVnd: 145_000,
        amountReceivedVnd: 145_000,
        reconciliation: 'EXACT',
        reconciliationNote: null,
        confirmedByName: 'checkout-e2e-a employee',
      },
    })
    expect(paymentResponse.body.closedAt).toEqual(expect.any(String))

    const sessionRow = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.sessionId,
      },
    })
    expect(sessionRow.status).toBe('CLOSED')
    expect(sessionRow.closeReason).toBe('PAYMENT_CONFIRMED')
    expect(sessionRow.closedByMembershipId).toBe(tenantA.membershipIds.employee)
    expect(sessionRow.closedAt).not.toBeNull()

    const payments = await prisma.payment.findMany({
      where: {
        sessionId: fixture.sessionId,
      },
    })
    expect(payments).toHaveLength(1)
    expect(payments[0]).toMatchObject({
      reconciliation: 'EXACT',
      reconciliationNote: null,
    })

    const serviceRequests = await prisma.serviceRequest.findMany({
      where: {
        sessionId: fixture.sessionId,
      },
    })
    expect(serviceRequests).toHaveLength(2)

    for (const request of serviceRequests) {
      expect(request.status).toBe('CANCELLED')
      expect(request.closedByMembershipId).toBe(tenantA.membershipIds.employee)
      expect(request.closedAt).not.toBeNull()
    }

    const secondPayment = await http().post(`/sessions/${fixture.sessionId}/payment`).set(auth(tenantA, 'owner')).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(secondPayment.status).toBe(409)
    expect(secondPayment.body.message).toBe('Error.SessionClosed')

    const orderAfterClose = await http()
      .post(`/guest/sessions/${fixture.sessionId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(orderAfterClose.status).toBe(409)
    expect(orderAfterClose.body.message).toBe('Error.SessionClosed')

    const guestOrdersAfterClose = await http()
      .get(`/guest/sessions/${fixture.sessionId}/orders`)
      .set(guestAuth(fixture))
    expect(guestOrdersAfterClose.status).toBe(409)
    expect(guestOrdersAfterClose.body.message).toBe('Error.SessionClosed')

    const abandonAfterClose = await http().post(`/sessions/${fixture.sessionId}/abandon`).set(auth(tenantA, 'employee'))
    expect(abandonAfterClose.status).toBe(409)
    expect(abandonAfterClose.body.message).toBe('Error.SessionClosed')

    const kitchenPayment = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'kitchen'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 145_000,
      })
    expect(kitchenPayment.status).toBe(403)

    const reopenResponse = await http().post('/guest/sessions').send({
      qrToken: fixture.qrToken,
      guestDisplayName: 'Khách bàn kế tiếp',
    })
    expect(reopenResponse.status).toBe(200)
    expect(reopenResponse.body.id).not.toBe(fixture.sessionId)
  })

  it('excludes cancelled items and validates reconciliation notes for underpaid and overpaid cash payments', async () => {
    const fixture = await createCheckoutFixture(tenantA)

    const cancelResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[1]}/status`)
      .set(auth(tenantA, 'employee'))
      .send({
        status: 'CANCELLED',
        note: 'Khách đổi ý',
      })
    expect(cancelResponse.status).toBe(200)

    const billResponse = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenantA, 'owner'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      amountDueVnd: 140_000,
      itemCount: 2,
    })
    expect(billResponse.body.items).toHaveLength(1)

    const missingNoteResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 130_000,
      })
    expect(missingNoteResponse.status).toBe(422)
    expect(missingNoteResponse.body.message).toBe('Error.ReconciliationNoteRequired')

    const noteOnExactResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 140_000,
        reconciliationNote: 'Không được có lý do',
      })
    expect(noteOnExactResponse.status).toBe(422)
    expect(noteOnExactResponse.body.message).toBe('Error.ReconciliationNoteNotAllowed')

    const stillOpen = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.sessionId,
      },
    })
    expect(stillOpen.status).toBe('OPEN')

    const underpaidResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 130_000,
        reconciliationNote: '  Khách thiếu 10.000đ  ',
      })
    expect(underpaidResponse.status).toBe(200)
    expect(underpaidResponse.body.payment).toMatchObject({
      reconciliation: 'UNDERPAID',
      reconciliationNote: 'Khách thiếu 10.000đ',
      amountDueVnd: 140_000,
      amountReceivedVnd: 130_000,
    })

    const overpaidFixture = await createCheckoutFixture(tenantB)
    const overpaidBillVersion = await getBillVersion(overpaidFixture, tenantB)
    const overpaidResponse = await http()
      .post(`/sessions/${overpaidFixture.sessionId}/payment`)
      .set(auth(tenantB, 'owner'))
      .send({
        method: 'CASH',
        billVersion: overpaidBillVersion,
        amountReceivedVnd: 150_000,
        reconciliationNote: '  Khách bo thêm  ',
      })
    expect(overpaidResponse.status).toBe(200)
    expect(overpaidResponse.body.closeReason).toBe('PAYMENT_CONFIRMED')
    expect(overpaidResponse.body.payment).toMatchObject({
      reconciliation: 'OVERPAID',
      reconciliationNote: 'Khách bo thêm',
      amountDueVnd: 145_000,
      amountReceivedVnd: 150_000,
      confirmedByName: 'checkout-e2e-b owner',
    })
  })

  it('closes an abandoned session without creating a payment and cancels open requests', async () => {
    const fixture = await createCheckoutFixture(tenantA)
    const serviceRequest = await createServiceRequest(fixture, 'CALL_STAFF')
    expect(serviceRequest.status).toBe(200)

    const kitchenAbandon = await http().post(`/sessions/${fixture.sessionId}/abandon`).set(auth(tenantA, 'kitchen'))
    expect(kitchenAbandon.status).toBe(403)

    const foreignAbandon = await http().post(`/sessions/${fixture.sessionId}/abandon`).set(auth(tenantB, 'owner'))
    expect(foreignAbandon.status).toBe(404)
    expect(foreignAbandon.body.message).toBe('Error.SessionNotFound')

    const abandonResponse = await http().post(`/sessions/${fixture.sessionId}/abandon`).set(auth(tenantA, 'owner'))
    expect(abandonResponse.status).toBe(200)
    expect(abandonResponse.body).toMatchObject({
      sessionId: fixture.sessionId,
      status: 'CLOSED',
      closeReason: 'ABANDONED_UNPAID',
      closedByName: 'checkout-e2e-a owner',
      amountDueVnd: 145_000,
      amountReceivedVnd: null,
      payment: null,
    })

    const sessionRow = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.sessionId,
      },
    })
    expect(sessionRow.status).toBe('CLOSED')
    expect(sessionRow.closeReason).toBe('ABANDONED_UNPAID')
    expect(sessionRow.closedByMembershipId).toBe(tenantA.membershipIds.owner)

    const paymentCount = await prisma.payment.count({
      where: {
        sessionId: fixture.sessionId,
      },
    })
    expect(paymentCount).toBe(0)

    const closedRequest = await prisma.serviceRequest.findUniqueOrThrow({
      where: {
        id: serviceRequest.body.id as string,
      },
    })
    expect(closedRequest.status).toBe('CANCELLED')
    expect(closedRequest.closedByMembershipId).toBe(tenantA.membershipIds.owner)
    expect(closedRequest.closedAt).not.toBeNull()

    const orderAfterAbandon = await http()
      .post(`/guest/sessions/${fixture.sessionId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(orderAfterAbandon.status).toBe(409)
    expect(orderAfterAbandon.body.message).toBe('Error.SessionClosed')
  })

  it('emits payment and session close events to staff and session rooms but not payment data to kitchen', async () => {
    const fixture = await createCheckoutFixture(tenantA)
    const ownerToken = await getRealtimeToken('/realtime/token', tenantA.tokens.owner)
    const kitchenToken = await getRealtimeToken('/realtime/token', tenantA.tokens.kitchen)
    const guestToken = await getRealtimeToken(`/guest/sessions/${fixture.sessionId}/realtime-token`, fixture.guestToken)

    const ownerSocket = await createSocket(ownerToken)
    const kitchenSocket = await createSocket(kitchenToken)
    const guestSocket = await createSocket(guestToken)
    const kitchenEvents: Array<{ event: string; payload: unknown }> = []

    kitchenSocket.on(paymentRealtimeEvents.confirmed, (payload: unknown) => {
      kitchenEvents.push({ event: paymentRealtimeEvents.confirmed, payload })
    })

    await wait(100)

    const ownerPaymentPromise = waitForEvent<PaymentConfirmedEventType>(ownerSocket, paymentRealtimeEvents.confirmed)
    const guestPaymentPromise = waitForEvent<PaymentConfirmedEventType>(guestSocket, paymentRealtimeEvents.confirmed)
    const ownerClosedPromise = waitForEvent<SessionClosedEventType>(ownerSocket, sessionRealtimeEvents.closed)
    const guestClosedPromise = waitForEvent<SessionClosedEventType>(guestSocket, sessionRealtimeEvents.closed)
    const kitchenClosedPromise = waitForEvent<SessionClosedEventType>(kitchenSocket, sessionRealtimeEvents.closed)

    const realtimeBillVersion = await getBillVersion(fixture, tenantA)
    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: realtimeBillVersion,
        amountReceivedVnd: 145_000,
      })
    expect(paymentResponse.status).toBe(200)

    const [ownerPayment, guestPayment, ownerClosed, guestClosed, kitchenClosed] = await Promise.all([
      ownerPaymentPromise,
      guestPaymentPromise,
      ownerClosedPromise,
      guestClosedPromise,
      kitchenClosedPromise,
    ])

    expect(ownerPayment).toEqual({
      sessionId: fixture.sessionId,
      paymentId: paymentResponse.body.payment.id,
      method: 'CASH',
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      reconciliation: 'EXACT',
      confirmedAt: paymentResponse.body.payment.confirmedAt,
    })
    expect(guestPayment).toEqual(ownerPayment)
    expect(ownerClosed).toEqual({
      sessionId: fixture.sessionId,
      closeReason: 'PAYMENT_CONFIRMED',
      closedAt: paymentResponse.body.closedAt,
    })
    expect(guestClosed).toEqual(ownerClosed)
    expect(kitchenClosed).toEqual(ownerClosed)

    await wait(150)
    expect(kitchenEvents).toHaveLength(0)
  })

  it('manages payment account settings with owner-only permissions', async () => {
    const initialResponse = await http().get('/settings/payment-account').set(auth(tenantB, 'owner'))
    expect(initialResponse.status).toBe(200)
    expect(initialResponse.body.account).toBeNull()

    const employeeGet = await http().get('/settings/payment-account').set(auth(tenantB, 'employee'))
    expect(employeeGet.status).toBe(403)

    const employeePut = await http().put('/settings/payment-account').set(auth(tenantB, 'employee')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(employeePut.status).toBe(403)

    const kitchenPut = await http().put('/settings/payment-account').set(auth(tenantB, 'kitchen')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(kitchenPut.status).toBe(403)

    const invalidResponse = await http().put('/settings/payment-account').set(auth(tenantB, 'owner')).send({
      bankBin: '123',
      accountNumber: 'abc',
      accountHolderName: '',
      isEnabled: true,
    })
    expect(invalidResponse.status).toBe(422)

    const updateResponse = await http().put('/settings/payment-account').set(auth(tenantB, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(updateResponse.status).toBe(200)
    expect(updateResponse.body.account).toMatchObject({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(updateResponse.body.account.updatedAt).toEqual(expect.any(String))

    const getResponse = await http().get('/settings/payment-account').set(auth(tenantB, 'owner'))
    expect(getResponse.status).toBe(200)
    expect(getResponse.body.account).toMatchObject({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
  })

  it('creates, reuses, and regenerates VietQR when the bill changes, and records guest transfer reports', async () => {
    const accountResponse = await http().put('/settings/payment-account').set(auth(tenantA, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(accountResponse.status).toBe(200)

    const fixture = await createCheckoutFixture(tenantA)

    const createQrResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenantA, 'employee'))
    expect(createQrResponse.status).toBe(200)
    expect(createQrResponse.body.qr).toMatchObject({
      sessionId: fixture.sessionId,
      version: 1,
      amountVnd: 145_000,
      invalidatedAt: null,
      transferReportedAt: null,
    })
    expect(createQrResponse.body.paymentReference).toMatch(/^SL[0-9A-F]{12}$/)
    expect(createQrResponse.body.qr.paymentReference).toBe(createQrResponse.body.paymentReference)
    expect(createQrResponse.body.qr.payload).toContain(createQrResponse.body.paymentReference)
    expect(createQrResponse.body.qr.payload).toContain('5406145000')
    expect(createQrResponse.body.qr.payload.startsWith('000201')).toBe(true)

    const firstQrId = createQrResponse.body.qr.id as string

    const reuseQrResponse = await http().post(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenantA, 'owner'))
    expect(reuseQrResponse.status).toBe(200)
    expect(reuseQrResponse.body.qr.id).toBe(firstQrId)
    expect(reuseQrResponse.body.qr.version).toBe(1)

    const qrCount = await prisma.paymentQr.count({
      where: {
        sessionId: fixture.sessionId,
      },
    })
    expect(qrCount).toBe(1)

    const staffQrResponse = await http().get(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenantA, 'owner'))
    expect(staffQrResponse.status).toBe(200)
    expect(staffQrResponse.body.qr.id).toBe(firstQrId)

    const kitchenQrResponse = await http()
      .get(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenantA, 'kitchen'))
    expect(kitchenQrResponse.status).toBe(403)

    const foreignQrResponse = await http().get(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(foreignQrResponse.status).toBe(404)
    expect(foreignQrResponse.body.message).toBe('Error.SessionNotFound')

    const guestQrResponse = await http().get(`/guest/sessions/${fixture.sessionId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr.id).toBe(firstQrId)

    const cancelItemResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[1]}/status`)
      .set(auth(tenantA, 'employee'))
      .send({
        status: 'CANCELLED',
        note: 'Khách đổi ý',
      })
    expect(cancelItemResponse.status).toBe(200)

    const invalidatedQr = await prisma.paymentQr.findUniqueOrThrow({
      where: {
        id: firstQrId,
      },
    })
    expect(invalidatedQr.invalidatedAt).not.toBeNull()

    const noActiveQrResponse = await http()
      .get(`/guest/sessions/${fixture.sessionId}/payment-qr`)
      .set(guestAuth(fixture))
    expect(noActiveQrResponse.status).toBe(200)
    expect(noActiveQrResponse.body.qr).toBeNull()

    const regeneratedQrResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenantA, 'employee'))
    expect(regeneratedQrResponse.status).toBe(200)
    expect(regeneratedQrResponse.body.qr).toMatchObject({
      version: 2,
      amountVnd: 140_000,
      invalidatedAt: null,
      transferReportedAt: null,
    })
    expect(regeneratedQrResponse.body.qr.id).not.toBe(firstQrId)
    expect(regeneratedQrResponse.body.qr.payload).toContain('5406140000')

    const secondQrId = regeneratedQrResponse.body.qr.id as string

    const oldQrReport = await http()
      .post(`/guest/sessions/${fixture.sessionId}/payment-qr/${firstQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(oldQrReport.status).toBe(404)
    expect(oldQrReport.body.message).toBe('Error.PaymentQrNotFound')

    const ownerToken = await getRealtimeToken('/realtime/token', tenantA.tokens.owner)
    const guestToken = await getRealtimeToken(`/guest/sessions/${fixture.sessionId}/realtime-token`, fixture.guestToken)
    const ownerSocket = await createSocket(ownerToken)
    const guestSocket = await createSocket(guestToken)

    await wait(100)

    const ownerQrChangedPromise = waitForEvent<PaymentQrChangedEventType>(ownerSocket, paymentQrRealtimeEvents.changed)
    const guestQrChangedPromise = waitForEvent<PaymentQrChangedEventType>(guestSocket, paymentQrRealtimeEvents.changed)

    const reportResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/payment-qr/${secondQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(reportResponse.status).toBe(200)
    expect(reportResponse.body).toMatchObject({
      id: secondQrId,
      transferReportedAt: expect.any(String),
    })

    const [ownerQrChanged, guestQrChanged] = await Promise.all([ownerQrChangedPromise, guestQrChangedPromise])
    expect(ownerQrChanged).toEqual({
      sessionId: fixture.sessionId,
      qrId: secondQrId,
      change: 'reported',
    })
    expect(guestQrChanged).toEqual(ownerQrChanged)

    const repeatReportResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/payment-qr/${secondQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(repeatReportResponse.status).toBe(200)
    expect(repeatReportResponse.body.transferReportedAt).toBe(reportResponse.body.transferReportedAt)

    const staffReportedQr = await http().get(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenantA, 'owner'))
    expect(staffReportedQr.status).toBe(200)
    expect(staffReportedQr.body.qr.transferReportedAt).toBe(reportResponse.body.transferReportedAt)
  })

  it('invalidates active QRs and emits invalidation when payment account details change', async () => {
    const tenant = await createTenantFixture('checkout-e2e-qr-change')
    const accountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(accountResponse.status).toBe(200)

    const fixture = await createCheckoutFixture(tenant)
    const qrResponse = await http().post(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const originalQrId = qrResponse.body.qr.id as string
    const originalPayload = qrResponse.body.qr.payload as string

    const ownerToken = await getRealtimeToken('/realtime/token', tenant.tokens.owner)
    const guestToken = await getRealtimeToken(`/guest/sessions/${fixture.sessionId}/realtime-token`, fixture.guestToken)
    const ownerSocket = await createSocket(ownerToken)
    const guestSocket = await createSocket(guestToken)
    await wait(100)

    const ownerInvalidatedPromise = waitForEvent<PaymentQrChangedEventType>(
      ownerSocket,
      paymentQrRealtimeEvents.changed,
    )
    const guestInvalidatedPromise = waitForEvent<PaymentQrChangedEventType>(
      guestSocket,
      paymentQrRealtimeEvents.changed,
    )

    const updatedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(updatedAccountResponse.status).toBe(200)

    const [ownerInvalidated, guestInvalidated] = await Promise.all([ownerInvalidatedPromise, guestInvalidatedPromise])
    expect(ownerInvalidated).toEqual({
      sessionId: fixture.sessionId,
      qrId: originalQrId,
      change: 'invalidated',
    })
    expect(guestInvalidated).toEqual(ownerInvalidated)

    const invalidatedQr = await prisma.paymentQr.findUniqueOrThrow({
      where: {
        id: originalQrId,
      },
    })
    expect(invalidatedQr.invalidatedAt).not.toBeNull()
    expect(invalidatedQr.transferReportedAt).toBeNull()

    const guestQrResponse = await http().get(`/guest/sessions/${fixture.sessionId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr).toBeNull()

    const regeneratedQrResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenant, 'employee'))
    expect(regeneratedQrResponse.status).toBe(200)
    expect(regeneratedQrResponse.body.qr).toMatchObject({
      version: 2,
      amountVnd: 145_000,
      invalidatedAt: null,
      transferReportedAt: null,
    })
    expect(regeneratedQrResponse.body.qr.id).not.toBe(originalQrId)
    expect(regeneratedQrResponse.body.qr.payload).not.toBe(originalPayload)
    expect(regeneratedQrResponse.body.qr.payload).toContain('9876543210')
  })

  it('blocks payment account changes while a reported transfer is awaiting reconciliation', async () => {
    const tenant = await createTenantFixture('checkout-e2e-transfer-pending')
    const accountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(accountResponse.status).toBe(200)

    const fixture = await createCheckoutFixture(tenant)
    const qrResponse = await http().post(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const reportResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/payment-qr/${qrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(reportResponse.status).toBe(200)

    const blockedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(blockedAccountResponse.status).toBe(409)
    expect(blockedAccountResponse.body.message).toBe('Error.PaymentQrTransferPending')

    const activeQr = await prisma.paymentQr.findUniqueOrThrow({
      where: {
        id: qrId,
      },
    })
    expect(activeQr.invalidatedAt).toBeNull()
    expect(activeQr.transferReportedAt).not.toBeNull()

    const guestQrResponse = await http().get(`/guest/sessions/${fixture.sessionId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr.id).toBe(qrId)

    const pendingBillVersion = await getBillVersion(fixture, tenant)
    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'VIETQR',
        billVersion: pendingBillVersion,
        amountReceivedVnd: 145_000,
      })
    expect(paymentResponse.status).toBe(200)

    const updatedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(updatedAccountResponse.status).toBe(200)
    expect(updatedAccountResponse.body.account.accountNumber).toBe('9876543210')
  })

  it('preserves a reported transfer after bill changes and requires reconciliation before new QR or account changes', async () => {
    const tenant = await createTenantFixture('checkout-e2e-pending-transfer-bill-change')
    await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    const fixture = await createCheckoutFixture(tenant)
    const qrResponse = await http().post(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const reportResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/payment-qr/${qrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(reportResponse.status).toBe(200)

    const cancelResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[1]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'CANCELLED', note: 'Khách đổi ý' })
    expect(cancelResponse.status).toBe(200)

    const guestQrResponse = await http().get(`/guest/sessions/${fixture.sessionId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr).toBeNull()
    expect(guestQrResponse.body.pendingTransfer).toMatchObject({
      qrId,
      version: 1,
      amountVnd: 145_000,
      invalidatedAt: expect.any(String),
      transferReportedAt: expect.any(String),
    })

    const billResponse = await http().get(`/sessions/${fixture.sessionId}/bill`).set(auth(tenant, 'employee'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body.pendingTransfer).toMatchObject({ qrId, amountVnd: 145_000 })

    const blockedQrResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenant, 'employee'))
    expect(blockedQrResponse.status).toBe(409)
    expect(blockedQrResponse.body.message).toBe('Error.PaymentQrTransferPending')

    const blockedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(blockedAccountResponse.status).toBe(409)

    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'VIETQR',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 145_000,
        reconciliationNote: 'Khách chuyển dư 5.000đ',
      })
    expect(paymentResponse.status).toBe(200)
    expect(paymentResponse.body.payment).toMatchObject({
      method: 'VIETQR',
      amountDueVnd: 140_000,
      amountReceivedVnd: 145_000,
      reconciliation: 'OVERPAID',
    })

    const updatedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(updatedAccountResponse.status).toBe(200)
  })

  it('rejects payment confirmation when the bill changed after it was loaded', async () => {
    const tenant = await createTenantFixture('checkout-e2e-bill-version')
    const fixture = await createCheckoutFixture(tenant)
    const initialBillVersion = await getBillVersion(fixture, tenant)

    const addOrderResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(addOrderResponse.status).toBe(201)

    const stalePaymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'CASH',
        billVersion: initialBillVersion,
        amountReceivedVnd: 145_000,
      })
    expect(stalePaymentResponse.status).toBe(409)
    expect(stalePaymentResponse.body.message).toBe('Error.BillChanged')

    const sessionRow = await prisma.session.findUniqueOrThrow({ where: { id: fixture.sessionId } })
    expect(sessionRow.status).toBe('OPEN')
    expect(await prisma.payment.count({ where: { sessionId: fixture.sessionId } })).toBe(0)

    const updatedBillVersion = await getBillVersion(fixture, tenant)
    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'CASH',
        billVersion: updatedBillVersion,
        amountReceivedVnd: 215_000,
      })
    expect(paymentResponse.status).toBe(200)
  })

  it('rejects orders and payments that exceed the database integer amount limit', async () => {
    const tenant = await createTenantFixture('checkout-e2e-amount-limit')
    const fixture = await createCheckoutFixture(tenant)
    const billVersion = await getBillVersion(fixture, tenant)

    const invalidPaymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'CASH',
        billVersion,
        amountReceivedVnd: 2_147_483_648,
      })
    expect(invalidPaymentResponse.status).toBe(422)

    await prisma.menuItem.update({
      where: { id: fixture.menuItemId },
      data: { priceVnd: 100_000_000 },
    })

    const overflowOrderResponse = await http()
      .post(`/guest/sessions/${fixture.sessionId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 22 }],
      })
    expect(overflowOrderResponse.status).toBe(422)
    expect(overflowOrderResponse.body.message).toBe('Error.OrderAmountLimitExceeded')
  })

  it('requires an enabled payment account and active QR before confirming a VietQR payment', async () => {
    const fixture = await createCheckoutFixture(tenantB)

    await prisma.restaurantPaymentAccount.deleteMany({
      where: {
        restaurantId: tenantB.restaurantId,
      },
    })

    const missingAccountResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenantB, 'owner'))
    expect(missingAccountResponse.status).toBe(422)
    expect(missingAccountResponse.body.message).toBe('Error.PaymentAccountUnavailable')

    const noQrBillVersion = await getBillVersion(fixture, tenantB)
    const noQrPaymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantB, 'owner'))
      .send({
        method: 'VIETQR',
        billVersion: noQrBillVersion,
        amountReceivedVnd: 145_000,
      })
    expect(noQrPaymentResponse.status).toBe(422)
    expect(noQrPaymentResponse.body.message).toBe('Error.PaymentQrRequired')

    const disabledAccountResponse = await http().put('/settings/payment-account').set(auth(tenantB, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: false,
    })
    expect(disabledAccountResponse.status).toBe(200)

    const disabledQrResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment-qr`)
      .set(auth(tenantB, 'owner'))
    expect(disabledQrResponse.status).toBe(422)
    expect(disabledQrResponse.body.message).toBe('Error.PaymentAccountUnavailable')

    const enabledAccountResponse = await http().put('/settings/payment-account').set(auth(tenantB, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(enabledAccountResponse.status).toBe(200)

    const qrResponse = await http().post(`/sessions/${fixture.sessionId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const paymentResponse = await http()
      .post(`/sessions/${fixture.sessionId}/payment`)
      .set(auth(tenantB, 'employee'))
      .send({
        method: 'VIETQR',
        billVersion: noQrBillVersion,
        amountReceivedVnd: 145_000,
      })
    expect(paymentResponse.status).toBe(200)
    expect(paymentResponse.body.closeReason).toBe('PAYMENT_CONFIRMED')
    expect(paymentResponse.body.payment).toMatchObject({
      method: 'VIETQR',
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      reconciliation: 'EXACT',
      reconciliationNote: null,
    })

    const invalidatedQr = await prisma.paymentQr.findUniqueOrThrow({
      where: {
        id: qrId,
      },
    })
    expect(invalidatedQr.invalidatedAt).not.toBeNull()

    const sessionRow = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.sessionId,
      },
    })
    expect(sessionRow.status).toBe('CLOSED')
    expect(sessionRow.closeReason).toBe('PAYMENT_CONFIRMED')
  })
})
