import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { createHmac, randomUUID } from 'node:crypto'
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
  tabId: string
  guestToken: string
  menuItemId: string
  itemIds: string[]
  optionId: string
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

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

const SEPAY_SECRET = 'seatly-e2e-webhook-secret-2026'
const SEPAY_ENV_KEYS = [
  'SEPAY_ENABLED',
  'SEPAY_RESTAURANT_ID',
  'SEPAY_WEBHOOK_SECRET',
  'SEPAY_API_KEY',
  'PAYMENT_API_KEY',
  'SEPAY_GATEWAY',
  'SEPAY_EXPECTED_GATEWAY',
  'SEPAY_BANK_BIN',
] as const
let sepaySequence = 0

const nextProviderTransactionId = () => {
  sepaySequence += 1
  return Date.now() * 1000 + sepaySequence
}

const clearSepayEnv = () => {
  for (const key of SEPAY_ENV_KEYS) {
    delete process.env[key]
  }
}

const configureSepay = (
  restaurantId: string,
  overrides: Partial<Record<(typeof SEPAY_ENV_KEYS)[number], string>> = {},
) => {
  process.env.SEPAY_ENABLED = 'true'
  process.env.SEPAY_RESTAURANT_ID = restaurantId
  process.env.SEPAY_WEBHOOK_SECRET = SEPAY_SECRET
  process.env.SEPAY_GATEWAY = 'Vietcombank'
  process.env.SEPAY_BANK_BIN = '970436'

  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
}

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

    const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({
      label: 'Khách checkout E2E',
    })
    expect(openResponse.status).toBe(200)

    const sessionId = openResponse.body.session.id as string
    const tabId = openResponse.body.tab.id as string
    const guestToken = openResponse.body.guestSessionToken as string

    const orderResponse = await http()
      .post(`/guest/tabs/${tabId}/orders`)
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
      tabId,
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
    const response = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'owner'))
    expect(response.status).toBe(200)
    return response.body.billVersion as string
  }

  const enableVietQrAccount = async (tenant: TenantFixture) => {
    const response = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(response.status).toBe(200)
    return response.body.account as { bankBin: string; accountNumber: string }
  }

  const createPaymentQr = async (fixture: CheckoutFixture, tenant: TenantFixture) => {
    const response = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(response.status).toBe(200)
    return response.body as {
      paymentReference: string
      settlementStatus: string
      orderingPaused: boolean
      qr: { id: string; version: number; amountVnd: number; payload: string; paymentReference: string }
    }
  }

  const buildSepayBody = (overrides: Record<string, unknown> = {}) => {
    const paymentReference = (overrides.paymentReference ?? overrides.code ?? 'SQ000000000000') as string

    return {
      id: nextProviderTransactionId(),
      gateway: 'Vietcombank',
      transactionDate: '2026-12-21 10:00:00',
      accountNumber: '0123456789',
      subAccount: '',
      code: paymentReference,
      content: `${paymentReference} chuyen tien`,
      transferType: 'in',
      description: 'Khach chuyen khoan',
      transferAmount: 145_000,
      accumulated: 500_000,
      referenceCode: `FT-${randomUUID()}`,
      ...overrides,
    }
  }

  const postSepayWebhook = (
    body: Record<string, unknown>,
    options: {
      timestamp?: number | null
      secret?: string
      signature?: string | null
      sentBody?: string
      signedBody?: string
    } = {},
  ) => {
    const rawBody = JSON.stringify(body)
    const signedBody = options.signedBody ?? rawBody
    const timestamp = options.timestamp === undefined ? Math.floor(Date.now() / 1000) : options.timestamp
    const signature =
      options.signature === undefined
        ? `sha256=${createHmac('sha256', options.secret ?? SEPAY_SECRET)
            .update(`${timestamp}.${signedBody}`)
            .digest('hex')}`
        : options.signature
    const requestBuilder = http().post('/webhooks/sepay').set('Content-Type', 'application/json')

    if (timestamp !== null) {
      requestBuilder.set('x-sepay-timestamp', String(timestamp))
    }

    if (signature !== null) {
      requestBuilder.set('x-sepay-signature', signature)
    }

    return requestBuilder.send(options.sentBody ?? rawBody)
  }

  const getReviewList = (tenant: TenantFixture) =>
    http().get('/payment-reviews').query({ status: 'REVIEW' }).set(auth(tenant, 'owner'))

  afterEach(() => {
    clearSepayEnv()
  })

  const createServiceRequest = (fixture: CheckoutFixture, type: 'CALL_STAFF' | 'REQUEST_BILL') => {
    return http().post(`/guest/tabs/${fixture.tabId}/service-requests`).set(guestAuth(fixture)).send({ type })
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

    app = moduleFixture.createNestApplication({ rawBody: true })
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

        await prisma.cashierShift.deleteMany({ where })
        await prisma.payment.deleteMany({ where })
        await prisma.sepayTransaction.deleteMany({ where })
        await prisma.paymentQr.deleteMany({ where })
        await prisma.serviceRequest.deleteMany({ where })
        await prisma.restaurantPaymentAccount.deleteMany({ where })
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

    const billResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenantA, 'employee'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      tabId: fixture.tabId,
      sessionId: fixture.sessionId,
      sessionStatus: 'OPEN',
      tabNumber: 1,
      tabLabel: 'Khách checkout E2E',
      tabStatus: 'OPEN',
      tableId: fixture.tableId,
      tableName: fixture.tableName,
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

    const kitchenBillResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenantA, 'kitchen'))
    expect(kitchenBillResponse.status).toBe(403)

    const foreignBillResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenantB, 'owner'))
    expect(foreignBillResponse.status).toBe(404)
    expect(foreignBillResponse.body.message).toBe('Error.BillTabNotFound')

    const callStaffResponse = await createServiceRequest(fixture, 'CALL_STAFF')
    expect(callStaffResponse.status).toBe(200)
    const billRequestResponse = await createServiceRequest(fixture, 'REQUEST_BILL')
    expect(billRequestResponse.status).toBe(200)

    const acknowledgeResponse = await http()
      .patch(`/service-requests/${billRequestResponse.body.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(acknowledgeResponse.status).toBe(200)

    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'employee')).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(paymentResponse.status).toBe(200)
    expect(paymentResponse.body).toMatchObject({
      tabId: fixture.tabId,
      sessionId: fixture.sessionId,
      sessionStatus: 'CLOSED',
      tabStatus: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      closedByName: 'checkout-e2e-a employee',
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      payment: {
        tabId: fixture.tabId,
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

    const secondPayment = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'owner')).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(secondPayment.status).toBe(409)
    expect(secondPayment.body.message).toBe('Error.SessionClosed')

    const orderAfterClose = await http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(orderAfterClose.status).toBe(409)
    expect(orderAfterClose.body.message).toBe('Error.SessionClosed')

    const guestOrdersAfterClose = await http().get(`/guest/tabs/${fixture.tabId}/orders`).set(guestAuth(fixture))
    expect(guestOrdersAfterClose.status).toBe(409)
    expect(guestOrdersAfterClose.body.message).toBe('Error.SessionClosed')

    const abandonAfterClose = await http().post(`/tabs/${fixture.tabId}/abandon`).set(auth(tenantA, 'employee'))
    expect(abandonAfterClose.status).toBe(409)
    expect(abandonAfterClose.body.message).toBe('Error.SessionClosed')

    const kitchenPayment = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'kitchen')).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(kitchenPayment.status).toBe(403)

    const reopenResponse = await http().post(`/guest/tables/${fixture.qrToken}/tabs`).send({
      label: 'Khách bàn kế tiếp',
    })
    expect(reopenResponse.status).toBe(200)
    expect(reopenResponse.body.session.id).not.toBe(fixture.sessionId)
    expect(reopenResponse.body.tab.label).toBe('Khách bàn kế tiếp')
  })

  it('keeps the session and table open after paying one tab and closes them with the last tab', async () => {
    const fixture = await createCheckoutFixture(tenantA)
    const secondTabResponse = await http().post(`/guest/tables/${fixture.qrToken}/tabs`).send({
      label: 'Nhóm 2',
    })
    expect(secondTabResponse.status).toBe(200)
    expect(secondTabResponse.body.session.id).toBe(fixture.sessionId)
    const secondTabId = secondTabResponse.body.tab.id as string
    const secondGuestAuth = {
      Authorization: `Bearer ${secondTabResponse.body.guestSessionToken as string}`,
    }

    const secondOrderResponse = await http()
      .post(`/guest/tabs/${secondTabId}/orders`)
      .set(secondGuestAuth)
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(secondOrderResponse.status).toBe(201)

    const firstBill = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenantA, 'employee'))
    expect(firstBill.status).toBe(200)
    const firstPayment = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'employee')).send({
      method: 'CASH',
      billVersion: firstBill.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(firstPayment.status).toBe(200)
    expect(firstPayment.body).toMatchObject({
      tabId: fixture.tabId,
      sessionId: fixture.sessionId,
      tabStatus: 'CLOSED',
      sessionStatus: 'OPEN',
      closeReason: 'PAYMENT_CONFIRMED',
    })

    const sessionWhileSecondOpen = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(sessionWhileSecondOpen.status).toBe('OPEN')

    const tableWhileSecondOpen = await http().get(`/tables/${fixture.tableId}`).set(auth(tenantA, 'employee'))
    expect(tableWhileSecondOpen.status).toBe(200)
    expect(tableWhileSecondOpen.body.currentSession).toMatchObject({
      id: fixture.sessionId,
      openTabCount: 1,
    })

    const secondPaymentOnClosedTab = await http()
      .post(`/tabs/${fixture.tabId}/payment`)
      .set(auth(tenantA, 'owner'))
      .send({
        method: 'CASH',
        billVersion: firstBill.body.billVersion,
        amountReceivedVnd: 145_000,
      })
    expect(secondPaymentOnClosedTab.status).toBe(409)
    expect(secondPaymentOnClosedTab.body.message).toBe('Error.BillTabClosed')

    const closedTabDetail = await http().get(`/guest/tabs/${fixture.tabId}`).set(guestAuth(fixture))
    expect(closedTabDetail.status).toBe(409)
    expect(closedTabDetail.body.message).toBe('Error.BillTabClosed')

    const paymentResult = await http().get(`/guest/tabs/${fixture.tabId}/payment-result`).set(guestAuth(fixture))
    expect(paymentResult.status).toBe(200)
    expect(paymentResult.body).toMatchObject({
      tabId: fixture.tabId,
      sessionId: fixture.sessionId,
      tabLabel: 'Khách checkout E2E',
      tableName: fixture.tableName,
      status: 'PAID',
    })

    const secondTabOrders = await http().get(`/guest/tabs/${secondTabId}/orders`).set(secondGuestAuth)
    expect(secondTabOrders.status).toBe(200)
    expect(secondTabOrders.body.batches).toHaveLength(1)

    const secondBill = await http().get(`/tabs/${secondTabId}/bill`).set(auth(tenantA, 'employee'))
    expect(secondBill.status).toBe(200)
    expect(secondBill.body).toMatchObject({
      tabId: secondTabId,
      tabNumber: 2,
      tabLabel: 'Nhóm 2',
      amountDueVnd: 70_000,
    })
    const lastPayment = await http().post(`/tabs/${secondTabId}/payment`).set(auth(tenantA, 'employee')).send({
      method: 'CASH',
      billVersion: secondBill.body.billVersion,
      amountReceivedVnd: 70_000,
    })
    expect(lastPayment.status).toBe(200)
    expect(lastPayment.body).toMatchObject({
      tabId: secondTabId,
      sessionId: fixture.sessionId,
      tabStatus: 'CLOSED',
      sessionStatus: 'CLOSED',
    })

    const closedSession = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(closedSession.status).toBe('CLOSED')
    const tableAfterLastTab = await http().get(`/tables/${fixture.tableId}`).set(auth(tenantA, 'employee'))
    expect(tableAfterLastTab.body.currentSession).toBeNull()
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

    const billResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenantA, 'owner'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      amountDueVnd: 140_000,
      itemCount: 2,
    })
    expect(billResponse.body.items).toHaveLength(1)

    const missingNoteResponse = await http()
      .post(`/tabs/${fixture.tabId}/payment`)
      .set(auth(tenantA, 'employee'))
      .send({
        method: 'CASH',
        billVersion: billResponse.body.billVersion,
        amountReceivedVnd: 130_000,
      })
    expect(missingNoteResponse.status).toBe(422)
    expect(missingNoteResponse.body.message).toBe('Error.ReconciliationNoteRequired')

    const noteOnExactResponse = await http()
      .post(`/tabs/${fixture.tabId}/payment`)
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

    const underpaidResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'employee')).send({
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
      .post(`/tabs/${overpaidFixture.tabId}/payment`)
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

    const kitchenAbandon = await http().post(`/tabs/${fixture.tabId}/abandon`).set(auth(tenantA, 'kitchen'))
    expect(kitchenAbandon.status).toBe(403)

    const foreignAbandon = await http().post(`/tabs/${fixture.tabId}/abandon`).set(auth(tenantB, 'owner'))
    expect(foreignAbandon.status).toBe(404)
    expect(foreignAbandon.body.message).toBe('Error.BillTabNotFound')

    const abandonResponse = await http().post(`/tabs/${fixture.tabId}/abandon`).set(auth(tenantA, 'owner'))
    expect(abandonResponse.status).toBe(200)
    expect(abandonResponse.body).toMatchObject({
      tabId: fixture.tabId,
      sessionId: fixture.sessionId,
      sessionStatus: 'CLOSED',
      tabStatus: 'CLOSED',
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
      .post(`/guest/tabs/${fixture.tabId}/orders`)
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
    const guestToken = await getRealtimeToken(`/guest/tabs/${fixture.tabId}/realtime-token`, fixture.guestToken)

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
    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantA, 'employee')).send({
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
      tabId: fixture.tabId,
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

    const createQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'employee'))
    expect(createQrResponse.status).toBe(200)
    expect(createQrResponse.body.qr).toMatchObject({
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      version: 1,
      amountVnd: 145_000,
      invalidatedAt: null,
      transferReportedAt: null,
    })
    expect(createQrResponse.body.paymentReference).toMatch(/^SQ[0-9A-F]{12}$/)
    expect(createQrResponse.body.qr.paymentReference).toBe(createQrResponse.body.paymentReference)
    expect(createQrResponse.body.qr.payload).toContain(createQrResponse.body.paymentReference)
    expect(createQrResponse.body.settlementStatus).toBe('UNCONFIRMED')
    expect(createQrResponse.body.orderingPaused).toBe(false)
    expect(createQrResponse.body.qr.payload).toContain('5406145000')
    expect(createQrResponse.body.qr.payload.startsWith('000201')).toBe(true)

    const firstQrId = createQrResponse.body.qr.id as string

    const reuseQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'owner'))
    expect(reuseQrResponse.status).toBe(200)
    expect(reuseQrResponse.body.qr.id).toBe(firstQrId)
    expect(reuseQrResponse.body.qr.version).toBe(1)

    const qrCount = await prisma.paymentQr.count({
      where: {
        sessionId: fixture.sessionId,
      },
    })
    expect(qrCount).toBe(1)

    const staffQrResponse = await http().get(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'owner'))
    expect(staffQrResponse.status).toBe(200)
    expect(staffQrResponse.body.qr.id).toBe(firstQrId)

    const kitchenQrResponse = await http().get(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'kitchen'))
    expect(kitchenQrResponse.status).toBe(403)

    const foreignQrResponse = await http().get(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(foreignQrResponse.status).toBe(404)
    expect(foreignQrResponse.body.message).toBe('Error.BillTabNotFound')

    const guestQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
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

    const noActiveQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
    expect(noActiveQrResponse.status).toBe(200)
    expect(noActiveQrResponse.body.qr).toBeNull()

    const regeneratedQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'employee'))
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
      .post(`/guest/tabs/${fixture.tabId}/payment-qr/${firstQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(oldQrReport.status).toBe(404)
    expect(oldQrReport.body.message).toBe('Error.PaymentQrNotFound')

    const ownerToken = await getRealtimeToken('/realtime/token', tenantA.tokens.owner)
    const guestToken = await getRealtimeToken(`/guest/tabs/${fixture.tabId}/realtime-token`, fixture.guestToken)
    const ownerSocket = await createSocket(ownerToken)
    const guestSocket = await createSocket(guestToken)

    await wait(100)

    const ownerQrChangedPromise = waitForEvent<PaymentQrChangedEventType>(ownerSocket, paymentQrRealtimeEvents.changed)
    const guestQrChangedPromise = waitForEvent<PaymentQrChangedEventType>(guestSocket, paymentQrRealtimeEvents.changed)

    const reportResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/payment-qr/${secondQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(reportResponse.status).toBe(200)
    expect(reportResponse.body).toMatchObject({
      id: secondQrId,
      transferReportedAt: expect.any(String),
    })

    const [ownerQrChanged, guestQrChanged] = await Promise.all([ownerQrChangedPromise, guestQrChangedPromise])
    expect(ownerQrChanged).toEqual({
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      qrId: secondQrId,
      change: 'reported',
    })
    expect(guestQrChanged).toEqual(ownerQrChanged)

    const repeatReportResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/payment-qr/${secondQrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(repeatReportResponse.status).toBe(200)
    expect(repeatReportResponse.body.transferReportedAt).toBe(reportResponse.body.transferReportedAt)

    const staffReportedQr = await http().get(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantA, 'owner'))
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
    const qrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const originalQrId = qrResponse.body.qr.id as string
    const originalPayload = qrResponse.body.qr.payload as string

    const ownerToken = await getRealtimeToken('/realtime/token', tenant.tokens.owner)
    const guestToken = await getRealtimeToken(`/guest/tabs/${fixture.tabId}/realtime-token`, fixture.guestToken)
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
      tabId: fixture.tabId,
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

    const guestQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr).toBeNull()

    const regeneratedQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'employee'))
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
    const qrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const reportResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/payment-qr/${qrId}/report-transfer`)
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

    const guestQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr.id).toBe(qrId)

    const pendingBillVersion = await getBillVersion(fixture, tenant)
    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'employee')).send({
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
    const qrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const reportResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/payment-qr/${qrId}/report-transfer`)
      .set(guestAuth(fixture))
    expect(reportResponse.status).toBe(200)

    const cancelResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[1]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'CANCELLED', note: 'Khách đổi ý' })
    expect(cancelResponse.status).toBe(200)

    const guestQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body.qr).toBeNull()
    expect(guestQrResponse.body.pendingTransfer).toMatchObject({
      qrId,
      version: 1,
      amountVnd: 145_000,
      invalidatedAt: expect.any(String),
      transferReportedAt: expect.any(String),
    })

    const billResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'employee'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body.pendingTransfer).toMatchObject({ qrId, amountVnd: 145_000 })

    const blockedQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'employee'))
    expect(blockedQrResponse.status).toBe(409)
    expect(blockedQrResponse.body.message).toBe('Error.PaymentQrTransferPending')

    const blockedAccountResponse = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(blockedAccountResponse.status).toBe(409)

    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'employee')).send({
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
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(addOrderResponse.status).toBe(201)

    const stalePaymentResponse = await http()
      .post(`/tabs/${fixture.tabId}/payment`)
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
    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'employee')).send({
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
      .post(`/tabs/${fixture.tabId}/payment`)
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
      .post(`/guest/tabs/${fixture.tabId}/orders`)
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

    const missingAccountResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(missingAccountResponse.status).toBe(422)
    expect(missingAccountResponse.body.message).toBe('Error.PaymentAccountUnavailable')

    const noQrBillVersion = await getBillVersion(fixture, tenantB)
    const noQrPaymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantB, 'owner')).send({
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

    const disabledQrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(disabledQrResponse.status).toBe(422)
    expect(disabledQrResponse.body.message).toBe('Error.PaymentAccountUnavailable')

    const enabledAccountResponse = await http().put('/settings/payment-account').set(auth(tenantB, 'owner')).send({
      bankBin: '970436',
      accountNumber: '0123456789',
      accountHolderName: 'NGUYEN VAN A',
      isEnabled: true,
    })
    expect(enabledAccountResponse.status).toBe(200)

    const qrResponse = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenantB, 'owner'))
    expect(qrResponse.status).toBe(200)
    const qrId = qrResponse.body.qr.id as string

    const paymentResponse = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenantB, 'employee')).send({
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

  it('rejects SePay webhook calls unless integration is configured and the raw body is validly signed', async () => {
    const tenant = await createTenantFixture('sepay-e2e-auth')
    const fixture = await createCheckoutFixture(tenant)

    clearSepayEnv()
    const disabledResponse = await postSepayWebhook(buildSepayBody())
    expect(disabledResponse.status).toBe(503)
    expect(disabledResponse.body.message).toBe('Error.SepayNotConfigured')

    configureSepay(tenant.restaurantId, { SEPAY_WEBHOOK_SECRET: undefined })
    const invalidConfigResponse = await postSepayWebhook(buildSepayBody())
    expect(invalidConfigResponse.status).toBe(503)
    expect(invalidConfigResponse.body.message).toBe('Error.SepayNotConfigured')

    configureSepay(tenant.restaurantId)
    const body = buildSepayBody({ content: 'khong co ma hop le' })
    const badSignature = await postSepayWebhook(body, { signature: `sha256=${'0'.repeat(64)}` })
    expect(badSignature.status).toBe(401)
    expect(badSignature.body.message).toBe('Error.InvalidSepaySignature')

    const missingSignature = await postSepayWebhook(body, { signature: null })
    expect(missingSignature.status).toBe(401)

    const expiredTimestamp = Math.floor(Date.now() / 1000) - 301
    const expiredResponse = await postSepayWebhook(body, { timestamp: expiredTimestamp })
    expect(expiredResponse.status).toBe(401)

    const futureTimestamp = Math.floor(Date.now() / 1000) + 301
    const futureResponse = await postSepayWebhook(body, { timestamp: futureTimestamp })
    expect(futureResponse.status).toBe(401)

    const signedBody = JSON.stringify(body)
    const tamperedBody = JSON.stringify({ ...body, transferAmount: 140_000 })
    const tamperedResponse = await postSepayWebhook(body, { signedBody, sentBody: tamperedBody })
    expect(tamperedResponse.status).toBe(401)

    const invalidPayloadResponse = await postSepayWebhook({ id: 1, gateway: 'Vietcombank' })
    expect(invalidPayloadResponse.status).toBe(400)
    expect(invalidPayloadResponse.body.message).toBe('Error.InvalidSepayPayload')

    const outgoingResponse = await postSepayWebhook(buildSepayBody({ transferType: 'out' }))
    expect(outgoingResponse.status).toBe(200)
    expect(outgoingResponse.body).toEqual({ success: true })

    configureSepay(tenant.restaurantId, {
      SEPAY_WEBHOOK_SECRET: undefined,
      PAYMENT_API_KEY: 'seatly-legacy-webhook-key',
      SEPAY_GATEWAY: undefined,
      SEPAY_EXPECTED_GATEWAY: 'Vietcombank',
    })
    const apiKeyBody = JSON.stringify(buildSepayBody({ transferType: 'out' }))
    const invalidApiKey = await http()
      .post('/sepay/webhook')
      .set('Content-Type', 'application/json')
      .set('Authorization', 'Apikey wrong-key')
      .send(apiKeyBody)
    expect(invalidApiKey.status).toBe(401)
    const missingApiKey = await http().post('/sepay/webhook').set('Content-Type', 'application/json').send(apiKeyBody)
    expect(missingApiKey.status).toBe(401)
    const validApiKey = await http()
      .post('/sepay/webhook')
      .set('Content-Type', 'application/json')
      .set('Authorization', 'Apikey seatly-legacy-webhook-key')
      .send(apiKeyBody)
    expect(validApiKey.status).toBe(200)
    expect(validApiKey.body).toEqual({ success: true })

    const legacyPathApiKey = await http()
      .post('/payments/sepay/webhook')
      .set('Content-Type', 'application/json')
      .set('Authorization', 'Apikey seatly-legacy-webhook-key')
      .send(apiKeyBody)
    expect(legacyPathApiKey.status).toBe(200)
    expect(legacyPathApiKey.body).toEqual({ success: true })

    const providerTestPayload = JSON.stringify(
      buildSepayBody({
        id: 0,
        gateway: 'SePay',
        accountNumber: '0000000000',
        subAccount: null,
        code: 'SEPAYTEST',
        content: 'SEPAY TEST WEBHOOK',
        transferAmount: 10_000,
        description: 'SePay test webhook delivery',
      }),
    )
    const providerTestResponse = await http()
      .post('/payments/sepay/webhook')
      .set('Content-Type', 'application/json')
      .set('Authorization', 'Apikey seatly-legacy-webhook-key')
      .send(providerTestPayload)
    expect(providerTestResponse.status).toBe(200)
    expect(providerTestResponse.body).toEqual({ success: true })

    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenant.restaurantId },
      }),
    ).toBe(0)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(0)
  })

  it('keeps a paid session waiting, pauses ordering, blocks double collection, and auto-settles on final delivery', async () => {
    const tenant = await createTenantFixture('sepay-e2e-waiting')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)

    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    const serviceRequest = await createServiceRequest(fixture, 'CALL_STAFF')
    expect(serviceRequest.status).toBe(200)

    configureSepay(tenant.restaurantId)
    const webhookBody = buildSepayBody({
      paymentReference: qrResponse.paymentReference,
      transferAmount: 145_000,
      code: null,
    })
    const webhookResponse = await postSepayWebhook(webhookBody)
    expect(webhookResponse.status).toBe(200)
    expect(webhookResponse.body).toEqual({ success: true })

    const transactions = await prisma.sepayTransaction.findMany({
      where: { restaurantId: tenant.restaurantId },
    })
    expect(transactions).toHaveLength(1)
    expect(transactions[0]).toMatchObject({
      status: 'WAITING_SERVICE',
      accountMatched: true,
      paymentQrId: qrResponse.qr.id,
      providerTransactionId: BigInt(webhookBody.id),
    })
    expect(transactions[0].waitingStartedAt).not.toBeNull()

    const sessionWhileWaiting = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(sessionWhileWaiting.status).toBe('OPEN')
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(0)

    const billResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'employee'))
    expect(billResponse.status).toBe(200)
    expect(billResponse.body).toMatchObject({
      settlementStatus: 'WAITING_SERVICE',
      orderingPaused: true,
      unservedItemCount: 2,
    })

    const guestSessionResponse = await http().get(`/guest/tabs/${fixture.tabId}`).set(guestAuth(fixture))
    expect(guestSessionResponse.status).toBe(200)
    expect(guestSessionResponse.body).toMatchObject({
      session: { id: fixture.sessionId, status: 'OPEN' },
      tab: {
        id: fixture.tabId,
        settlementStatus: 'WAITING_SERVICE',
        orderingPaused: true,
      },
    })

    const guestQrResponse = await http().get(`/guest/tabs/${fixture.tabId}/payment-qr`).set(guestAuth(fixture))
    expect(guestQrResponse.status).toBe(200)
    expect(guestQrResponse.body).toMatchObject({
      qr: null,
      paymentReference: null,
      settlementStatus: 'WAITING_SERVICE',
      orderingPaused: true,
    })

    const pausedOrderResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(pausedOrderResponse.status).toBe(409)
    expect(pausedOrderResponse.body.message).toBe('Error.OrderingPaused')

    const existingBatch = await prisma.orderBatch.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    const repeatBatchResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: existingBatch.idempotencyKey,
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(repeatBatchResponse.status).toBe(201)
    expect(repeatBatchResponse.body.id).toBe(existingBatch.id)
    expect(
      await prisma.orderBatch.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(1)

    const blockedPayment = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'employee')).send({
      method: 'CASH',
      billVersion: billResponse.body.billVersion,
      amountReceivedVnd: 145_000,
    })
    expect(blockedPayment.status).toBe(409)
    expect(blockedPayment.body.message).toBe('Error.PaymentUnderReview')

    const blockedAbandon = await http().post(`/tabs/${fixture.tabId}/abandon`).set(auth(tenant, 'employee'))
    expect(blockedAbandon.status).toBe(409)
    expect(blockedAbandon.body.message).toBe('Error.PaymentUnderReview')

    const blockedQr = await http().post(`/tabs/${fixture.tabId}/payment-qr`).set(auth(tenant, 'owner'))
    expect(blockedQr.status).toBe(409)
    expect(blockedQr.body.message).toBe('Error.PaymentUnderReview')

    const blockedAccountChange = await http().put('/settings/payment-account').set(auth(tenant, 'owner')).send({
      bankBin: '970422',
      accountNumber: '9876543210',
      accountHolderName: 'NGUYEN VAN B',
      isEnabled: true,
    })
    expect(blockedAccountChange.status).toBe(409)
    expect(blockedAccountChange.body.message).toBe('Error.PaymentUnderReview')

    const serveResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[0]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'SERVED' })
    expect(serveResponse.status).toBe(200)
    expect(serveResponse.body.status).toBe('SERVED')

    const closedSession = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(closedSession).toMatchObject({
      status: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      closeSource: 'SEPAY',
      closedByMembershipId: null,
    })
    expect(closedSession.closedAt).not.toBeNull()

    const payment = await prisma.payment.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    expect(payment).toMatchObject({
      method: 'VIETQR',
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      reconciliation: 'EXACT',
      reconciliationNote: null,
      confirmationSource: 'SEPAY',
      confirmedByMembershipId: null,
      sepayTransactionId: transactions[0].id,
    })

    const appliedTransaction = await prisma.sepayTransaction.findUniqueOrThrow({
      where: { id: transactions[0].id },
    })
    expect(appliedTransaction).toMatchObject({
      status: 'APPLIED',
      resolvedAt: expect.anything(),
      resolvedByMembershipId: null,
      resolutionNote: null,
    })

    const invalidatedQr = await prisma.paymentQr.findUniqueOrThrow({
      where: { id: qrResponse.qr.id },
    })
    expect(invalidatedQr.invalidatedAt).not.toBeNull()

    const cancelledRequest = await prisma.serviceRequest.findUniqueOrThrow({
      where: { id: serviceRequest.body.id as string },
    })
    expect(cancelledRequest).toMatchObject({
      status: 'CANCELLED',
      closedByMembershipId: null,
    })
    expect(cancelledRequest.closedAt).not.toBeNull()

    const duplicateResponse = await postSepayWebhook(webhookBody)
    expect(duplicateResponse.status).toBe(200)
    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenant.restaurantId },
      }),
    ).toBe(1)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(1)

    const reportDate = toVietnamDate(payment.confirmedAt)
    const reportResponse = await http()
      .get('/reports/overview')
      .query({ from: reportDate, to: reportDate })
      .set(auth(tenant, 'owner'))
    expect(reportResponse.status).toBe(200)
    expect(reportResponse.body.summary).toMatchObject({
      revenueVnd: 145_000,
      paidSessionCount: 1,
      closedSessionCount: 1,
    })
  })

  it('pauses and auto-settles only the early-paid tab while other tabs keep ordering', async () => {
    const tenant = await createTenantFixture('sepay-e2e-multitab')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)
    const secondTabResponse = await http().post(`/guest/tables/${fixture.qrToken}/tabs`).send({
      label: 'Nhóm chưa trả',
    })
    expect(secondTabResponse.status).toBe(200)
    const secondTabId = secondTabResponse.body.tab.id as string
    const secondGuestAuth = {
      Authorization: `Bearer ${secondTabResponse.body.guestSessionToken as string}`,
    }

    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })
    const firstTabQr = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)
    const webhookResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: firstTabQr.paymentReference,
        transferAmount: 145_000,
        code: null,
      }),
    )
    expect(webhookResponse.status).toBe(200)

    const firstTabWhileWaiting = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'employee'))
    expect(firstTabWhileWaiting.body).toMatchObject({
      settlementStatus: 'WAITING_SERVICE',
      orderingPaused: true,
    })

    const secondTabWhileFirstPaused = await http().get(`/guest/tabs/${secondTabId}`).set(secondGuestAuth)
    expect(secondTabWhileFirstPaused.status).toBe(200)
    expect(secondTabWhileFirstPaused.body.tab).toMatchObject({
      id: secondTabId,
      settlementStatus: 'UNCONFIRMED',
      orderingPaused: false,
    })

    const secondTabOrder = await http()
      .post(`/guest/tabs/${secondTabId}/orders`)
      .set(secondGuestAuth)
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(secondTabOrder.status).toBe(201)

    const serveFirstTabFinalItem = await http()
      .patch(`/orders/items/${fixture.itemIds[0]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'SERVED' })
    expect(serveFirstTabFinalItem.status).toBe(200)

    const closedFirstTab = await prisma.billTab.findUniqueOrThrow({ where: { id: fixture.tabId } })
    expect(closedFirstTab).toMatchObject({
      status: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      closeSource: 'SEPAY',
    })
    const sessionAfterFirstSettlement = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(sessionAfterFirstSettlement.status).toBe('OPEN')
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(1)

    const tableWhileSecondOpen = await http().get(`/tables/${fixture.tableId}`).set(auth(tenant, 'owner'))
    expect(tableWhileSecondOpen.body.currentSession).toMatchObject({
      id: fixture.sessionId,
      openTabCount: 1,
    })

    const secondTabBill = await http().get(`/tabs/${secondTabId}/bill`).set(auth(tenant, 'employee'))
    expect(secondTabBill.status).toBe(200)
    expect(secondTabBill.body.settlementStatus).toBe('UNCONFIRMED')
    expect(secondTabBill.body.orderingPaused).toBe(false)

    const secondTabPayment = await http().post(`/tabs/${secondTabId}/payment`).set(auth(tenant, 'employee')).send({
      method: 'CASH',
      billVersion: secondTabBill.body.billVersion,
      amountReceivedVnd: secondTabBill.body.amountDueVnd,
    })
    expect(secondTabPayment.status).toBe(200)
    expect(secondTabPayment.body.sessionStatus).toBe('CLOSED')
  })

  it('moves a waiting transfer to review when the bill changes and allows only the owner to resolve it', async () => {
    const tenant = await createTenantFixture('sepay-e2e-bill-change')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)

    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)

    const webhookResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 145_000,
      }),
    )
    expect(webhookResponse.status).toBe(200)

    const cancelResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[0]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'CANCELLED', note: 'Khách đổi ý' })
    expect(cancelResponse.status).toBe(200)

    const reviewTransaction = await prisma.sepayTransaction.findFirstOrThrow({
      where: { restaurantId: tenant.restaurantId },
    })
    expect(reviewTransaction).toMatchObject({
      status: 'REVIEW',
      reasonCode: 'BILL_CHANGED',
    })
    expect(reviewTransaction.waitingStartedAt).not.toBeNull()

    const sessionWhileReview = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(sessionWhileReview.status).toBe('OPEN')

    const billResponse = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'employee'))
    expect(billResponse.body).toMatchObject({
      settlementStatus: 'REVIEW',
      orderingPaused: true,
      amountDueVnd: 5_000,
      unservedItemCount: 0,
    })

    const blockedOrder = await http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(blockedOrder.status).toBe(409)
    expect(blockedOrder.body.message).toBe('Error.OrderingPaused')

    const employeeList = await getReviewList(tenant).set(auth(tenant, 'employee'))
    expect(employeeList.status).toBe(403)

    const employeeResolve = await http()
      .post(`/payment-reviews/${reviewTransaction.id}/resolve`)
      .set(auth(tenant, 'employee'))
      .send({ action: 'DISMISS', reason: 'Nhân viên tự xử lý' })
    expect(employeeResolve.status).toBe(403)

    const ownerList = await getReviewList(tenant)
    expect(ownerList.status).toBe(200)
    expect(ownerList.body.items).toHaveLength(1)
    expect(ownerList.body.items[0]).toMatchObject({
      id: reviewTransaction.id,
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      tabLabel: 'Khách checkout E2E',
      tableName: fixture.tableName,
      sessionStatus: 'OPEN',
      billAmountDueVnd: 5_000,
      billUnservedItemCount: 0,
      amountVnd: '145000',
      reasonCode: 'BILL_CHANGED',
      accountMatched: true,
      transferCode: qrResponse.paymentReference,
    })
    expect(ownerList.body.items[0].billVersion).toEqual(expect.any(String))

    const missingReason = await http()
      .post(`/payment-reviews/${reviewTransaction.id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({ action: 'DISMISS', reason: '   ' })
    expect(missingReason.status).toBe(422)

    const dismissResponse = await http()
      .post(`/payment-reviews/${reviewTransaction.id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({ action: 'DISMISS', reason: 'Khách chuyển nhầm, đã liên hệ xử lý ngoài hệ thống' })
    expect(dismissResponse.status).toBe(200)
    expect(dismissResponse.body).toMatchObject({
      id: reviewTransaction.id,
      status: 'DISMISSED',
      sessionId: fixture.sessionId,
      sessionStatus: 'OPEN',
      orderingPaused: false,
      settlementStatus: 'UNCONFIRMED',
      paymentId: null,
    })

    const dismissedTransaction = await prisma.sepayTransaction.findUniqueOrThrow({
      where: { id: reviewTransaction.id },
    })
    expect(dismissedTransaction).toMatchObject({
      status: 'DISMISSED',
      resolvedByMembershipId: tenant.membershipIds.owner,
      resolutionNote: 'Khách chuyển nhầm, đã liên hệ xử lý ngoài hệ thống',
    })
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(0)

    const secondResolve = await http()
      .post(`/payment-reviews/${reviewTransaction.id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({ action: 'DISMISS', reason: 'Xử lý lại' })
    expect(secondResolve.status).toBe(409)
    expect(secondResolve.body.message).toBe('Error.PaymentReviewConflict')

    const listAfterResolve = await getReviewList(tenant)
    expect(listAfterResolve.body.items).toHaveLength(0)

    const orderAfterDismiss = await http()
      .post(`/guest/tabs/${fixture.tabId}/orders`)
      .set(guestAuth(fixture))
      .send({
        idempotencyKey: randomUUID(),
        items: [{ menuItemId: fixture.menuItemId, quantity: 1 }],
      })
    expect(orderAfterDismiss.status).toBe(201)
  })

  it('lets the owner apply a mismatched transfer with reconciliation details and records it as a manual source', async () => {
    const tenant = await createTenantFixture('sepay-e2e-owner-apply')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)
    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)

    const webhookResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 140_000,
      }),
    )
    expect(webhookResponse.status).toBe(200)

    const reviewTransaction = await prisma.sepayTransaction.findFirstOrThrow({
      where: { restaurantId: tenant.restaurantId },
    })
    expect(reviewTransaction).toMatchObject({
      status: 'REVIEW',
      reasonCode: 'AMOUNT_MISMATCH',
      accountMatched: true,
    })
    expect(reviewTransaction.waitingStartedAt).toBeNull()

    const ownerList = await getReviewList(tenant)
    expect(ownerList.status).toBe(200)
    expect(ownerList.body.items[0]).toMatchObject({
      id: reviewTransaction.id,
      tabId: fixture.tabId,
      tabLabel: 'Khách checkout E2E',
      reasonCode: 'AMOUNT_MISMATCH',
      amountVnd: '140000',
      billAmountDueVnd: 145_000,
      sessionStatus: 'OPEN',
    })
    const billVersion = ownerList.body.items[0].billVersion as string

    const server = await http().get(`/guest/tabs/${fixture.tabId}`).set(guestAuth(fixture))
    expect(server.body.tab.orderingPaused).toBe(false)

    const blockedManualPayment = await http()
      .post(`/tabs/${fixture.tabId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'VIETQR',
        billVersion,
        amountReceivedVnd: 140_000,
        reconciliationNote: 'Khách chuyển thiếu 5.000đ',
      })
    expect(blockedManualPayment.status).toBe(409)
    expect(blockedManualPayment.body.message).toBe('Error.PaymentUnderReview')

    const reason = 'Khách chuyển thiếu 5.000đ, thu bù bằng tiền mặt'
    const resolveResponse = await http()
      .post(`/payment-reviews/${reviewTransaction.id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({
        action: 'APPLY',
        reason,
        billVersion,
      })
    expect(resolveResponse.status).toBe(200)
    expect(resolveResponse.body).toMatchObject({
      id: reviewTransaction.id,
      status: 'APPLIED',
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      tabStatus: 'CLOSED',
      sessionStatus: 'CLOSED',
      orderingPaused: false,
      settlementStatus: 'PAID',
      paymentId: expect.any(String),
    })

    const payment = await prisma.payment.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    expect(payment).toMatchObject({
      id: resolveResponse.body.paymentId,
      method: 'VIETQR',
      amountDueVnd: 145_000,
      amountReceivedVnd: 140_000,
      reconciliation: 'UNDERPAID',
      reconciliationNote: reason,
      confirmationSource: 'MANUAL',
      confirmedByMembershipId: tenant.membershipIds.owner,
      sepayTransactionId: reviewTransaction.id,
    })

    const appliedTransaction = await prisma.sepayTransaction.findUniqueOrThrow({
      where: { id: reviewTransaction.id },
    })
    expect(appliedTransaction).toMatchObject({
      status: 'APPLIED',
      resolvedByMembershipId: tenant.membershipIds.owner,
      resolutionNote: reason,
    })

    const closedSession = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(closedSession).toMatchObject({
      status: 'CLOSED',
      closeReason: 'PAYMENT_CONFIRMED',
      closeSource: 'MANUAL',
      closedByMembershipId: tenant.membershipIds.owner,
    })

    expect((await getReviewList(tenant)).body.items).toHaveLength(0)
  })

  it('keeps two real transfers distinct, preserves the pause until all are resolved, and ignores webhook retries', async () => {
    const tenant = await createTenantFixture('sepay-e2e-multiple')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)

    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)

    const firstBody = buildSepayBody({
      paymentReference: qrResponse.paymentReference,
      transferAmount: 145_000,
    })
    const secondBody = {
      ...buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 145_000,
      }),
      referenceCode: `FT-${randomUUID()}`,
    }
    expect((await postSepayWebhook(firstBody)).status).toBe(200)
    expect((await postSepayWebhook(secondBody)).status).toBe(200)

    const transactions = await prisma.sepayTransaction.findMany({
      where: { restaurantId: tenant.restaurantId },
      orderBy: { receivedAt: 'asc' },
    })
    expect(transactions).toHaveLength(2)
    expect(transactions.every((transaction) => transaction.status === 'REVIEW')).toBe(true)
    expect(transactions.every((transaction) => transaction.reasonCode === 'MULTIPLE_TRANSFERS')).toBe(true)
    expect(transactions.every((transaction) => transaction.waitingStartedAt !== null)).toBe(true)

    const duplicateSecond = await postSepayWebhook(secondBody)
    expect(duplicateSecond.status).toBe(200)
    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenant.restaurantId },
      }),
    ).toBe(2)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(0)

    const qrAfterMultiple = await prisma.paymentQr.findUniqueOrThrow({
      where: { id: qrResponse.qr.id },
    })
    expect(qrAfterMultiple.invalidatedAt).not.toBeNull()

    const listResponse = await getReviewList(tenant)
    expect(listResponse.body.items).toHaveLength(2)

    const dismissFirst = await http()
      .post(`/payment-reviews/${transactions[0].id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({ action: 'DISMISS', reason: 'Giữ lại giao dịch còn lại để kiểm tra' })
    expect(dismissFirst.status).toBe(200)
    expect(dismissFirst.body).toMatchObject({
      sessionStatus: 'OPEN',
      orderingPaused: true,
      settlementStatus: 'REVIEW',
    })

    const dismissSecond = await http()
      .post(`/payment-reviews/${transactions[1].id}/resolve`)
      .set(auth(tenant, 'owner'))
      .send({ action: 'DISMISS', reason: 'Đã hoàn trả ngoài hệ thống' })
    expect(dismissSecond.status).toBe(200)
    expect(dismissSecond.body).toMatchObject({
      sessionStatus: 'OPEN',
      orderingPaused: false,
      settlementStatus: 'UNCONFIRMED',
    })
  })

  it('does not link a transfer from another tenant or an unknown code to another table', async () => {
    const tenantA = await createTenantFixture('sepay-e2e-tenant-a')
    const tenantB = await createTenantFixture('sepay-e2e-tenant-b')
    await enableVietQrAccount(tenantA)
    await enableVietQrAccount(tenantB)
    const fixtureB = await createCheckoutFixture(tenantB)
    const qrB = await createPaymentQr(fixtureB, tenantB)
    configureSepay(tenantA.restaurantId)

    const crossTenantResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: qrB.paymentReference,
        transferAmount: 145_000,
      }),
    )
    expect(crossTenantResponse.status).toBe(200)

    const crossTenantTransaction = await prisma.sepayTransaction.findFirstOrThrow({
      where: { restaurantId: tenantA.restaurantId, reasonCode: 'CROSS_TENANT_CODE' },
    })
    expect(crossTenantTransaction).toMatchObject({
      status: 'REVIEW',
      paymentQrId: null,
      transferCode: null,
    })

    const unknownCodeResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: 'SQFFFFFFFFFFFF',
        transferAmount: 145_000,
      }),
    )
    expect(unknownCodeResponse.status).toBe(200)

    const unknownTransaction = await prisma.sepayTransaction.findFirstOrThrow({
      where: { restaurantId: tenantA.restaurantId, reasonCode: 'QR_NOT_FOUND' },
    })
    expect(unknownTransaction).toMatchObject({
      status: 'REVIEW',
      paymentQrId: null,
      transferCode: 'SQFFFFFFFFFFFF',
    })

    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenantB.restaurantId },
      }),
    ).toBe(0)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixtureB.sessionId },
      }),
    ).toBe(0)
    expect((await prisma.session.findUniqueOrThrow({ where: { id: fixtureB.sessionId } })).status).toBe('OPEN')
    expect((await getReviewList(tenantB)).body.items).toHaveLength(0)
    expect((await getReviewList(tenantA)).body.items).toHaveLength(2)
  })

  it('settles exactly once when a matching webhook and final delivery race', async () => {
    const tenant = await createTenantFixture('sepay-e2e-race-delivery')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)

    const [webhookResponse, serveResponse] = await Promise.all([
      postSepayWebhook(
        buildSepayBody({
          paymentReference: qrResponse.paymentReference,
          transferAmount: 145_000,
        }),
      ),
      http()
        .patch(`/orders/items/${fixture.itemIds[0]}/status`)
        .set(auth(tenant, 'employee'))
        .send({ status: 'SERVED' }),
    ])

    expect(webhookResponse.status).toBe(200)
    expect(serveResponse.status).toBe(200)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(1)
    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenant.restaurantId },
      }),
    ).toBe(1)

    const payment = await prisma.payment.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    expect(payment).toMatchObject({
      confirmationSource: 'SEPAY',
      method: 'VIETQR',
      amountReceivedVnd: 145_000,
    })
    const session = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(session).toMatchObject({
      status: 'CLOSED',
      closeSource: 'SEPAY',
    })
  })

  it('prevents double collection when manual confirmation races with a matching webhook', async () => {
    const tenant = await createTenantFixture('sepay-e2e-race-manual')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)
    await prisma.orderItem.updateMany({
      where: { id: { in: fixture.itemIds } },
      data: { status: 'SERVED' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    const billVersion = await getBillVersion(fixture, tenant)
    configureSepay(tenant.restaurantId)

    const [webhookResponse, manualResponse] = await Promise.all([
      postSepayWebhook(
        buildSepayBody({
          paymentReference: qrResponse.paymentReference,
          transferAmount: 145_000,
        }),
      ),
      http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'employee')).send({
        method: 'CASH',
        billVersion,
        amountReceivedVnd: 145_000,
      }),
    ])

    expect(webhookResponse.status).toBe(200)
    expect([200, 409]).toContain(manualResponse.status)
    expect(
      await prisma.payment.count({
        where: { sessionId: fixture.sessionId },
      }),
    ).toBe(1)
    expect(
      await prisma.sepayTransaction.count({
        where: { restaurantId: tenant.restaurantId },
      }),
    ).toBe(1)

    const session = await prisma.session.findUniqueOrThrow({
      where: { id: fixture.sessionId },
    })
    expect(session.status).toBe('CLOSED')
    expect(session.closeReason).toBe('PAYMENT_CONFIRMED')

    const transaction = await prisma.sepayTransaction.findFirstOrThrow({
      where: { restaurantId: tenant.restaurantId },
    })
    expect(['APPLIED', 'REVIEW']).toContain(transaction.status)

    if (manualResponse.status === 200) {
      expect(transaction.status).toBe('REVIEW')
    }
  })

  it('exposes owner-only reconciliation summary and ledger across payments, QR states, and bank exceptions', async () => {
    const tenant = await createTenantFixture('reconciliation-e2e')
    await enableVietQrAccount(tenant)

    const paymentFixture = await createCheckoutFixture(tenant)
    await prisma.orderItem.updateMany({
      where: { id: { in: paymentFixture.itemIds } },
      data: { status: 'SERVED' },
    })
    const billVersion = await getBillVersion(paymentFixture, tenant)
    const paymentResponse = await http()
      .post(`/tabs/${paymentFixture.tabId}/payment`)
      .set(auth(tenant, 'employee'))
      .send({
        method: 'CASH',
        billVersion,
        amountReceivedVnd: 145_000,
      })
    expect(paymentResponse.status).toBe(200)

    const qrFixture = await createCheckoutFixture(tenant)
    const qrResponse = await createPaymentQr(qrFixture, tenant)
    const today = toVietnamDate(new Date())

    expect((await http().get('/reconciliation/summary').set(auth(tenant, 'employee'))).status).toBe(403)
    expect((await http().get('/reconciliation/ledger').set(auth(tenant, 'employee'))).status).toBe(403)

    const summaryBefore = await http()
      .get('/reconciliation/summary')
      .query({ from: today, to: today })
      .set(auth(tenant, 'owner'))
    expect(summaryBefore.status).toBe(200)
    expect(summaryBefore.body.payments).toMatchObject({
      paymentCount: 1,
      amountDueVnd: 145_000,
      amountReceivedVnd: 145_000,
      differenceVnd: 0,
      exactCount: 1,
      cashCount: 1,
      cashReceivedVnd: 145_000,
      manualCount: 1,
      sepayCount: 0,
    })
    expect(summaryBefore.body.pending).toMatchObject({
      waitingServiceCount: 0,
      reviewCount: 0,
      pendingQrCount: 1,
      pendingQrAmountVnd: 145_000,
    })

    const paymentLedger = await http()
      .get('/reconciliation/ledger')
      .query({
        from: today,
        to: today,
        kind: 'PAYMENT',
        status: 'SUCCESS',
      })
      .set(auth(tenant, 'owner'))
    expect(paymentLedger.status).toBe(200)
    expect(paymentLedger.body.items).toHaveLength(1)
    expect(paymentLedger.body.items[0]).toMatchObject({
      kind: 'PAYMENT',
      status: 'SUCCESS',
      amountVnd: '145000',
      paymentMethod: 'CASH',
      confirmationSource: 'MANUAL',
      confirmedByName: 'reconciliation-e2e employee',
      tableName: paymentFixture.tableName,
      tabId: paymentFixture.tabId,
      tabLabel: 'Khách checkout E2E',
      sessionStatus: 'CLOSED',
    })

    const pendingQrLedger = await http()
      .get('/reconciliation/ledger')
      .query({
        kind: 'QR',
        status: 'PENDING',
        q: qrResponse.paymentReference,
      })
      .set(auth(tenant, 'owner'))
    expect(pendingQrLedger.status).toBe(200)
    expect(pendingQrLedger.body.items).toHaveLength(1)
    expect(pendingQrLedger.body.items[0]).toMatchObject({
      kind: 'QR',
      status: 'PENDING',
      transferCode: qrResponse.paymentReference,
      amountVnd: '145000',
      tableName: qrFixture.tableName,
      tabId: qrFixture.tabId,
      tabLabel: 'Khách checkout E2E',
    })

    const firstPage = await http()
      .get('/reconciliation/ledger')
      .query({
        from: today,
        to: today,
        limit: 1,
      })
      .set(auth(tenant, 'owner'))
    expect(firstPage.status).toBe(200)
    expect(firstPage.body.items).toHaveLength(1)
    expect(firstPage.body.nextCursor).toEqual(expect.any(String))

    const secondPage = await http()
      .get('/reconciliation/ledger')
      .query({
        from: today,
        to: today,
        limit: 1,
        cursor: firstPage.body.nextCursor,
      })
      .set(auth(tenant, 'owner'))
    expect(secondPage.status).toBe(200)
    expect(secondPage.body.items).toHaveLength(1)
    expect(secondPage.body.items[0].id).not.toBe(firstPage.body.items[0].id)

    configureSepay(tenant.restaurantId)
    const webhookResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 144_000,
      }),
    )
    expect(webhookResponse.status).toBe(200)

    const summaryAfter = await http()
      .get('/reconciliation/summary')
      .query({ from: today, to: today })
      .set(auth(tenant, 'owner'))
    expect(summaryAfter.status).toBe(200)
    expect(summaryAfter.body.pending).toMatchObject({
      reviewCount: 1,
      reviewAmountVnd: 144_000,
      pendingQrCount: 0,
      pendingQrAmountVnd: 0,
    })

    const reviewLedger = await http()
      .get('/reconciliation/ledger')
      .query({ kind: 'BANK_TRANSACTION', status: 'REVIEW' })
      .set(auth(tenant, 'owner'))
    expect(reviewLedger.status).toBe(200)
    expect(reviewLedger.body.items).toHaveLength(1)
    expect(reviewLedger.body.items[0]).toMatchObject({
      kind: 'BANK_TRANSACTION',
      status: 'REVIEW',
      transferCode: qrResponse.paymentReference,
      amountVnd: '144000',
      tableName: qrFixture.tableName,
      tabId: qrFixture.tabId,
      tabLabel: 'Khách checkout E2E',
      reasonCode: 'AMOUNT_MISMATCH',
    })
  })

  it('tracks pending SePay transfers separately from cashier shift totals and recognizes them in the confirming shift', async () => {
    const tenant = await createTenantFixture('cashier-shift-sepay')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)

    await prisma.orderItem.update({
      where: { id: fixture.itemIds[1] },
      data: { status: 'SERVED' },
    })
    await prisma.orderItem.update({
      where: { id: fixture.itemIds[0] },
      data: { status: 'READY' },
    })

    const openFirstShift = await http()
      .post('/cashier-shifts/open')
      .set(auth(tenant, 'employee'))
      .send({ openingCashVnd: 500_000 })
    expect(openFirstShift.status).toBe(200)
    expect((await http().get('/cashier-shifts/current').set(auth(tenant, 'kitchen'))).status).toBe(403)

    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)
    const webhookResponse = await postSepayWebhook(
      buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 145_000,
        code: null,
      }),
    )
    expect(webhookResponse.status).toBe(200)

    const currentWhileWaiting = await http().get('/cashier-shifts/current').set(auth(tenant, 'employee'))
    expect(currentWhileWaiting.status).toBe(200)
    expect(currentWhileWaiting.body.shift).toMatchObject({
      id: openFirstShift.body.id,
      transferRevenueVnd: 0,
      totalRevenueVnd: 0,
      paymentCount: 0,
    })
    expect(currentWhileWaiting.body.pendingSepay).toEqual({
      count: 1,
      amountVnd: 145_000,
    })

    const closeFirstShift = await http()
      .post(`/cashier-shifts/${openFirstShift.body.id}/close`)
      .set(auth(tenant, 'employee'))
      .send({ countedCashVnd: 500_000 })
    expect(closeFirstShift.status).toBe(200)
    expect(closeFirstShift.body).toMatchObject({
      status: 'CLOSED',
      transferRevenueVnd: 0,
      totalRevenueVnd: 0,
      paymentCount: 0,
      cashDifferenceVnd: 0,
    })

    const openSecondShift = await http()
      .post('/cashier-shifts/open')
      .set(auth(tenant, 'owner'))
      .send({ openingCashVnd: 0 })
    expect(openSecondShift.status).toBe(200)

    const serveResponse = await http()
      .patch(`/orders/items/${fixture.itemIds[0]}/status`)
      .set(auth(tenant, 'employee'))
      .send({ status: 'SERVED' })
    expect(serveResponse.status).toBe(200)

    const payment = await prisma.payment.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    expect(payment.confirmationSource).toBe('SEPAY')

    const currentAfterSettlement = await http().get('/cashier-shifts/current').set(auth(tenant, 'owner'))
    expect(currentAfterSettlement.status).toBe(200)
    expect(currentAfterSettlement.body.pendingSepay).toEqual({
      count: 0,
      amountVnd: 0,
    })
    expect(currentAfterSettlement.body.shift).toMatchObject({
      id: openSecondShift.body.id,
      transferRevenueVnd: 145_000,
      totalRevenueVnd: 145_000,
      paymentCount: 1,
    })

    const closeSecondShift = await http()
      .post(`/cashier-shifts/${openSecondShift.body.id}/close`)
      .set(auth(tenant, 'owner'))
      .send({ countedCashVnd: 0 })
    expect(closeSecondShift.status).toBe(200)
    expect(closeSecondShift.body).toMatchObject({
      status: 'CLOSED',
      transferRevenueVnd: 145_000,
      totalRevenueVnd: 145_000,
      paymentCount: 1,
      cashDifferenceVnd: 0,
    })
  })

  it('sets SePay confirmedAt after waiting on a concurrent restaurant lock', async () => {
    const tenant = await createTenantFixture('cashier-shift-lock')
    await enableVietQrAccount(tenant)
    const fixture = await createCheckoutFixture(tenant)

    await prisma.orderItem.updateMany({
      where: { id: { in: fixture.itemIds } },
      data: { status: 'SERVED' },
    })
    const qrResponse = await createPaymentQr(fixture, tenant)
    configureSepay(tenant.restaurantId)

    let releaseLock!: () => void
    const lockReleased = new Promise<void>((resolve) => {
      releaseLock = resolve
    })
    let markLockAcquired!: () => void
    const lockAcquired = new Promise<void>((resolve) => {
      markLockAcquired = resolve
    })

    const lockTransaction = prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM restaurants WHERE id = ${tenant.restaurantId}::uuid FOR UPDATE`
      markLockAcquired()
      await lockReleased
    })

    await lockAcquired
    const webhookPromise = postSepayWebhook(
      buildSepayBody({
        paymentReference: qrResponse.paymentReference,
        transferAmount: 145_000,
        code: null,
      }),
    )
    await wait(200)
    const releasedAt = new Date()
    releaseLock()

    await lockTransaction
    const webhookResponse = await webhookPromise
    expect(webhookResponse.status).toBe(200)

    const payment = await prisma.payment.findFirstOrThrow({
      where: { sessionId: fixture.sessionId },
    })
    expect(payment.confirmationSource).toBe('SEPAY')
    expect(payment.confirmedAt.getTime()).toBeGreaterThanOrEqual(releasedAt.getTime())
  })

  it('warns when an open shift is overdue and returns daily breakdown for multi-day shifts', async () => {
    const tenant = await createTenantFixture('cashier-shift-overdue')
    const openShift = await http()
      .post('/cashier-shifts/open')
      .set(auth(tenant, 'owner'))
      .send({ openingCashVnd: 500_000 })
    expect(openShift.status).toBe(200)
    expect(openShift.body).toMatchObject({
      isOverdue: false,
      elapsedMinutes: expect.any(Number),
    })

    const createPaidFixture = async () => {
      const fixture = await createCheckoutFixture(tenant)
      const bill = await http().get(`/tabs/${fixture.tabId}/bill`).set(auth(tenant, 'owner'))
      expect(bill.status).toBe(200)
      const payment = await http().post(`/tabs/${fixture.tabId}/payment`).set(auth(tenant, 'owner')).send({
        method: 'CASH',
        billVersion: bill.body.billVersion,
        amountReceivedVnd: 145_000,
      })
      expect(payment.status).toBe(200)
      return fixture
    }

    const firstFixture = await createPaidFixture()
    const secondFixture = await createPaidFixture()

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date())
    const getPart = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value
    const todayHcmStart = new Date(`${getPart('year')}-${getPart('month')}-${getPart('day')}T00:00:00.000+07:00`)
    const dayMs = 24 * 60 * 60 * 1000
    const openedAt = new Date(todayHcmStart.getTime() - 2 * dayMs + 8 * 60 * 60 * 1000)
    const firstConfirmedAt = new Date(todayHcmStart.getTime() - 2 * dayMs + 10 * 60 * 60 * 1000)
    const secondConfirmedAt = new Date(todayHcmStart.getTime() - dayMs + 11 * 60 * 60 * 1000)
    const payments = await prisma.payment.findMany({
      where: { sessionId: { in: [firstFixture.sessionId, secondFixture.sessionId] } },
    })
    const paymentBySession = new Map(payments.map((payment) => [payment.sessionId, payment]))
    expect(paymentBySession.get(firstFixture.sessionId)).toBeDefined()
    expect(paymentBySession.get(secondFixture.sessionId)).toBeDefined()

    await prisma.cashierShift.update({
      where: { id: openShift.body.id },
      data: { openedAt },
    })
    await prisma.payment.update({
      where: { id: paymentBySession.get(firstFixture.sessionId)!.id },
      data: { confirmedAt: firstConfirmedAt },
    })
    await prisma.payment.update({
      where: { id: paymentBySession.get(secondFixture.sessionId)!.id },
      data: { confirmedAt: secondConfirmedAt },
    })

    const current = await http().get('/cashier-shifts/current').set(auth(tenant, 'employee'))
    expect(current.status).toBe(200)
    expect(current.body.shift).toMatchObject({
      id: openShift.body.id,
      isOverdue: true,
      cashRevenueVnd: 290_000,
      totalRevenueVnd: 290_000,
      paymentCount: 2,
    })
    expect(current.body.shift.elapsedMinutes).toBeGreaterThanOrEqual(16 * 60)

    const closeResponse = await http()
      .post(`/cashier-shifts/${openShift.body.id}/close`)
      .set(auth(tenant, 'owner'))
      .send({ countedCashVnd: 790_000 })
    expect(closeResponse.status).toBe(200)
    expect(closeResponse.body).toMatchObject({
      status: 'CLOSED',
      isOverdue: false,
      cashRevenueVnd: 290_000,
      totalRevenueVnd: 290_000,
      paymentCount: 2,
      cashDifferenceVnd: 0,
    })

    const history = await http().get('/cashier-shifts?limit=20').set(auth(tenant, 'owner'))
    expect(history.status).toBe(200)
    const historyRow = history.body.shifts.find((shift: { id: string }) => shift.id === openShift.body.id)
    expect(historyRow).toMatchObject({
      id: openShift.body.id,
      isOverdue: false,
      dailyBreakdown: [
        {
          date: toVietnamDate(firstConfirmedAt),
          cashRevenueVnd: 145_000,
          transferRevenueVnd: 0,
          totalRevenueVnd: 145_000,
          paymentCount: 1,
        },
        {
          date: toVietnamDate(secondConfirmedAt),
          cashRevenueVnd: 145_000,
          transferRevenueVnd: 0,
          totalRevenueVnd: 145_000,
          paymentCount: 1,
        },
      ],
    })
  })
})
