import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import { io, type Socket } from 'socket.io-client'
import request from 'supertest'
import { App } from 'supertest/types'
import {
  serviceRequestRealtimeEvents,
  type ServiceRequestCreatedEventType,
  type ServiceRequestUpdatedEventType,
} from '@seatly/shared'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(60_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run service request e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

interface SessionFixture {
  tableId: string
  tableName: string
  qrToken: string
  sessionId: string
  tabId: string
  guestToken: string
}

type ServiceRequestType = 'CALL_STAFF' | 'REQUEST_BILL'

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

describe('Service requests HTTP and realtime (e2e)', () => {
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

  const createSessionFixture = async (tenant: TenantFixture): Promise<SessionFixture> => {
    const tableName = `Bàn SR ${randomUUID().slice(0, 6)}`
    const table = await prisma.diningTable.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: tableName,
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
      },
    })

    const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({
      label: 'Khách service request E2E',
    })

    expect(openResponse.status).toBe(200)

    return {
      tableId: table.id,
      tableName,
      qrToken: table.qrToken,
      sessionId: openResponse.body.session.id as string,
      tabId: openResponse.body.tab.id as string,
      guestToken: openResponse.body.guestSessionToken as string,
    }
  }

  const guestAuth = (fixture: SessionFixture) => ({
    Authorization: `Bearer ${fixture.guestToken}`,
  })

  const createRequest = (fixture: SessionFixture, type: ServiceRequestType) => {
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
    tenantA = await createTenantFixture('m4-e2e-a')
    tenantB = await createTenantFixture('m4-e2e-b')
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

        await prisma.serviceRequest.deleteMany({ where })
        await prisma.billTab.deleteMany({ where })
        await prisma.session.deleteMany({ where })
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

  it('creates one open request per type, returns existing on retry, and isolates tenants', async () => {
    const fixtureA = await createSessionFixture(tenantA)
    const fixtureB = await createSessionFixture(tenantB)

    const missingGuestCredential = await http().get(`/guest/tabs/${fixtureA.tabId}/service-requests`)
    expect(missingGuestCredential.status).toBe(401)
    expect(missingGuestCredential.body.message).toBe('Error.MissingGuestSessionToken')

    const staffCredentialRejected = await http()
      .post(`/guest/tabs/${fixtureA.tabId}/service-requests`)
      .set(auth(tenantA, 'kitchen'))
      .send({ type: 'CALL_STAFF' })
    expect(staffCredentialRejected.status).toBe(401)
    expect(staffCredentialRejected.body.message).toBe('Error.InvalidGuestSessionToken')

    const concurrentResponses = await Promise.all([
      createRequest(fixtureA, 'CALL_STAFF'),
      createRequest(fixtureA, 'CALL_STAFF'),
    ])

    for (const response of concurrentResponses) {
      expect(response.status).toBe(200)
      expect(response.body).toMatchObject({
        sessionId: fixtureA.sessionId,
        tabId: null,
        type: 'CALL_STAFF',
        status: 'PENDING',
        acknowledgedAt: null,
        closedAt: null,
      })
    }

    const callStaffId = concurrentResponses[0].body.id as string
    expect(concurrentResponses[1].body.id).toBe(callStaffId)

    const callStaffCount = await prisma.serviceRequest.count({
      where: {
        sessionId: fixtureA.sessionId,
        type: 'CALL_STAFF',
      },
    })
    expect(callStaffCount).toBe(1)

    const retryResponse = await createRequest(fixtureA, 'CALL_STAFF')
    expect(retryResponse.status).toBe(200)
    expect(retryResponse.body.id).toBe(callStaffId)

    const requestBillResponse = await createRequest(fixtureA, 'REQUEST_BILL')
    expect(requestBillResponse.status).toBe(200)
    expect(requestBillResponse.body).toMatchObject({
      sessionId: fixtureA.sessionId,
      tabId: fixtureA.tabId,
      type: 'REQUEST_BILL',
      status: 'PENDING',
    })
    expect(requestBillResponse.body.id).not.toBe(callStaffId)

    const guestListResponse = await http()
      .get(`/guest/tabs/${fixtureA.tabId}/service-requests`)
      .set(guestAuth(fixtureA))
    expect(guestListResponse.status).toBe(200)
    expect(guestListResponse.body.sessionId).toBe(fixtureA.sessionId)
    expect(guestListResponse.body.tabId).toBe(fixtureA.tabId)
    expect(guestListResponse.body.requests).toHaveLength(2)
    expect(guestListResponse.body.requests.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining([callStaffId, requestBillResponse.body.id]),
    )

    const staffListResponse = await http().get('/service-requests').set(auth(tenantA, 'owner'))
    expect(staffListResponse.status).toBe(200)
    expect(staffListResponse.body.requests).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: callStaffId,
          type: 'CALL_STAFF',
          status: 'PENDING',
          tab: null,
          session: expect.objectContaining({
            id: fixtureA.sessionId,
            tableId: fixtureA.tableId,
            tableName: fixtureA.tableName,
          }),
        }),
        expect.objectContaining({
          id: requestBillResponse.body.id,
          type: 'REQUEST_BILL',
          status: 'PENDING',
          tab: expect.objectContaining({
            id: fixtureA.tabId,
            label: 'Khách service request E2E',
          }),
        }),
      ]),
    )

    const kitchenListResponse = await http().get('/service-requests').set(auth(tenantA, 'kitchen'))
    expect(kitchenListResponse.status).toBe(403)

    const foreignTenantResponse = await http()
      .patch(`/service-requests/${callStaffId}/status`)
      .set(auth(tenantB, 'owner'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(foreignTenantResponse.status).toBe(404)
    expect(foreignTenantResponse.body.message).toBe('Error.ServiceRequestNotFound')

    const foreignGuestList = await http().get(`/guest/tabs/${fixtureB.tabId}/service-requests`).set(guestAuth(fixtureB))
    expect(foreignGuestList.status).toBe(200)
    expect(foreignGuestList.body.requests).toHaveLength(0)

    const crossSessionCancel = await http()
      .post(`/guest/tabs/${fixtureB.tabId}/service-requests/${callStaffId}/cancel`)
      .set(guestAuth(fixtureB))
    expect(crossSessionCancel.status).toBe(404)
    expect(crossSessionCancel.body.message).toBe('Error.ServiceRequestNotFound')

    const foreignStaffList = await http().get('/service-requests').set(auth(tenantB, 'owner'))
    expect(foreignStaffList.status).toBe(200)
    expect(foreignStaffList.body.requests).toHaveLength(0)
  })

  it('enforces state transitions, guest cancellation, timestamps, and closed sessions', async () => {
    const fixture = await createSessionFixture(tenantA)

    const callStaffResponse = await createRequest(fixture, 'CALL_STAFF')
    const callStaffId = callStaffResponse.body.id as string

    const guestCancelResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/service-requests/${callStaffId}/cancel`)
      .set(guestAuth(fixture))
    expect(guestCancelResponse.status).toBe(200)
    expect(guestCancelResponse.body).toMatchObject({
      id: callStaffId,
      tabId: null,
      status: 'CANCELLED',
      acknowledgedAt: null,
      acknowledgedByName: null,
      closedByName: null,
    })
    expect(guestCancelResponse.body.closedAt).toEqual(expect.any(String))

    const cancelAgainResponse = await http()
      .post(`/guest/tabs/${fixture.tabId}/service-requests/${callStaffId}/cancel`)
      .set(guestAuth(fixture))
    expect(cancelAgainResponse.status).toBe(409)
    expect(cancelAgainResponse.body.message).toBe('Error.ServiceRequestStatusConflict')

    const billResponse = await createRequest(fixture, 'REQUEST_BILL')
    const billRequestId = billResponse.body.id as string

    const kitchenPatchResponse = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(kitchenPatchResponse.status).toBe(403)

    const directDoneResponse = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'DONE' })
    expect(directDoneResponse.status).toBe(409)
    expect(directDoneResponse.body.message).toBe('Error.ServiceRequestStatusConflict')

    const acknowledgeResponse = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(acknowledgeResponse.status).toBe(200)
    expect(acknowledgeResponse.body).toMatchObject({
      id: billRequestId,
      status: 'ACKNOWLEDGED',
      acknowledgedByName: 'm4-e2e-a employee',
      closedAt: null,
      closedByName: null,
    })
    expect(acknowledgeResponse.body.acknowledgedAt).toEqual(expect.any(String))

    const guestCancelAfterAck = await http()
      .post(`/guest/tabs/${fixture.tabId}/service-requests/${billRequestId}/cancel`)
      .set(guestAuth(fixture))
    expect(guestCancelAfterAck.status).toBe(409)
    expect(guestCancelAfterAck.body.message).toBe('Error.ServiceRequestStatusConflict')

    const duplicateAcknowledge = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(duplicateAcknowledge.status).toBe(409)

    const doneResponse = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'DONE' })
    expect(doneResponse.status).toBe(200)
    expect(doneResponse.body).toMatchObject({
      id: billRequestId,
      status: 'DONE',
      acknowledgedByName: 'm4-e2e-a employee',
      closedByName: 'm4-e2e-a owner',
    })
    expect(doneResponse.body.closedAt).toEqual(expect.any(String))

    const doneAgainResponse = await http()
      .patch(`/service-requests/${billRequestId}/status`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'DONE' })
    expect(doneAgainResponse.status).toBe(409)

    const secondCallResponse = await createRequest(fixture, 'CALL_STAFF')
    const secondCallId = secondCallResponse.body.id as string

    const secondAck = await http()
      .patch(`/service-requests/${secondCallId}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(secondAck.status).toBe(200)

    const staffCancelResponse = await http()
      .patch(`/service-requests/${secondCallId}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'CANCELLED' })
    expect(staffCancelResponse.status).toBe(200)
    expect(staffCancelResponse.body).toMatchObject({
      id: secondCallId,
      status: 'CANCELLED',
      closedByName: 'm4-e2e-a employee',
    })

    const activeStaffList = await http().get('/service-requests').set(auth(tenantA, 'owner'))
    expect(activeStaffList.status).toBe(200)
    const activeStaffRequestIds = activeStaffList.body.requests.map((item: { id: string }) => item.id)
    expect(activeStaffRequestIds).not.toContain(billRequestId)
    expect(activeStaffRequestIds).not.toContain(secondCallId)

    const closedFixture = await createSessionFixture(tenantA)
    const closedRequest = await createRequest(closedFixture, 'CALL_STAFF')
    expect(closedRequest.status).toBe(200)

    const closedAck = await http()
      .patch(`/service-requests/${closedRequest.body.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(closedAck.status).toBe(200)

    await prisma.session.update({
      where: {
        id: closedFixture.sessionId,
      },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closeReason: 'PAYMENT_CONFIRMED',
        closeSource: 'MANUAL',
        closedByMembershipId: tenantA.membershipIds.employee,
      },
    })

    const createAfterClose = await createRequest(closedFixture, 'REQUEST_BILL')
    expect(createAfterClose.status).toBe(409)
    expect(createAfterClose.body.message).toBe('Error.SessionClosed')

    const listAfterClose = await http()
      .get(`/guest/tabs/${closedFixture.tabId}/service-requests`)
      .set(guestAuth(closedFixture))
    expect(listAfterClose.status).toBe(409)
    expect(listAfterClose.body.message).toBe('Error.SessionClosed')

    const cancelAfterClose = await http()
      .post(`/guest/tabs/${closedFixture.tabId}/service-requests/${closedRequest.body.id}/cancel`)
      .set(guestAuth(closedFixture))
    expect(cancelAfterClose.status).toBe(409)
    expect(cancelAfterClose.body.message).toBe('Error.SessionClosed')

    const staffUpdateAfterClose = await http()
      .patch(`/service-requests/${closedRequest.body.id}/status`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'DONE' })
    expect(staffUpdateAfterClose.status).toBe(409)
    expect(staffUpdateAfterClose.body.message).toBe('Error.SessionClosed')

    const staffListAfterClose = await http().get('/service-requests').set(auth(tenantA, 'owner'))
    expect(staffListAfterClose.status).toBe(200)
    expect(staffListAfterClose.body.requests.map((item: { id: string }) => item.id)).not.toContain(
      closedRequest.body.id,
    )
  })

  it('emits service request events to staff and session rooms but not kitchen', async () => {
    const fixture = await createSessionFixture(tenantA)
    const ownerToken = await getRealtimeToken('/realtime/token', tenantA.tokens.owner)
    const kitchenToken = await getRealtimeToken('/realtime/token', tenantA.tokens.kitchen)
    const guestToken = await getRealtimeToken(`/guest/tabs/${fixture.tabId}/realtime-token`, fixture.guestToken)

    const ownerSocket = await createSocket(ownerToken)
    const kitchenSocket = await createSocket(kitchenToken)
    const guestSocket = await createSocket(guestToken)
    const kitchenEvents: Array<{ event: string; payload: unknown }> = []

    kitchenSocket.on(serviceRequestRealtimeEvents.created, (payload: unknown) => {
      kitchenEvents.push({ event: serviceRequestRealtimeEvents.created, payload })
    })
    kitchenSocket.on(serviceRequestRealtimeEvents.updated, (payload: unknown) => {
      kitchenEvents.push({ event: serviceRequestRealtimeEvents.updated, payload })
    })

    await wait(100)

    const ownerCreatedPromise = waitForEvent<ServiceRequestCreatedEventType>(
      ownerSocket,
      serviceRequestRealtimeEvents.created,
    )
    const guestCreatedPromise = waitForEvent<ServiceRequestCreatedEventType>(
      guestSocket,
      serviceRequestRealtimeEvents.created,
    )

    const createResponse = await createRequest(fixture, 'CALL_STAFF')
    expect(createResponse.status).toBe(200)

    const [ownerCreated, guestCreated] = await Promise.all([ownerCreatedPromise, guestCreatedPromise])
    expect(ownerCreated).toEqual({
      sessionId: fixture.sessionId,
      tabId: null,
      requestId: createResponse.body.id,
      type: 'CALL_STAFF',
      createdAt: createResponse.body.createdAt,
    })
    expect(guestCreated).toEqual(ownerCreated)

    const ownerUpdatedPromise = waitForEvent<ServiceRequestUpdatedEventType>(
      ownerSocket,
      serviceRequestRealtimeEvents.updated,
    )
    const guestUpdatedPromise = waitForEvent<ServiceRequestUpdatedEventType>(
      guestSocket,
      serviceRequestRealtimeEvents.updated,
    )

    const updateResponse = await http()
      .patch(`/service-requests/${createResponse.body.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACKNOWLEDGED' })
    expect(updateResponse.status).toBe(200)

    const [ownerUpdated, guestUpdated] = await Promise.all([ownerUpdatedPromise, guestUpdatedPromise])
    expect(ownerUpdated).toEqual({
      sessionId: fixture.sessionId,
      tabId: null,
      requestId: createResponse.body.id,
      type: 'CALL_STAFF',
      fromStatus: 'PENDING',
      toStatus: 'ACKNOWLEDGED',
      updatedAt: updateResponse.body.updatedAt,
    })
    expect(guestUpdated).toEqual(ownerUpdated)

    const ownerBillRequestPromise = waitForEvent<ServiceRequestCreatedEventType>(
      ownerSocket,
      serviceRequestRealtimeEvents.created,
    )
    const guestBillRequestPromise = waitForEvent<ServiceRequestCreatedEventType>(
      guestSocket,
      serviceRequestRealtimeEvents.created,
    )
    const billRequestResponse = await createRequest(fixture, 'REQUEST_BILL')
    expect(billRequestResponse.status).toBe(200)

    const [ownerBillRequest, guestBillRequest] = await Promise.all([ownerBillRequestPromise, guestBillRequestPromise])
    expect(ownerBillRequest).toEqual({
      sessionId: fixture.sessionId,
      tabId: fixture.tabId,
      requestId: billRequestResponse.body.id,
      type: 'REQUEST_BILL',
      createdAt: billRequestResponse.body.createdAt,
    })
    expect(guestBillRequest).toEqual(ownerBillRequest)

    await wait(150)
    expect(kitchenEvents).toHaveLength(0)
  })
})
