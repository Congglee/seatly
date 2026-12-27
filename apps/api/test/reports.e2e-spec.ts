import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(60_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run reports e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

interface ReportDataset {
  tableId: string
  phoId: string
  teaId: string
}

interface FixtureItemInput {
  menuItemId: string
  nameSnapshot: string
  unitPriceVnd: number
  quantity: number
  status?: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED' | 'REJECTED'
}

interface ClosedSessionInput {
  tenant: TenantFixture
  tableId: string
  closedAt: Date
  items: FixtureItemInput[]
  payment?: {
    reconciliation: 'EXACT' | 'UNDERPAID' | 'OVERPAID'
    amountReceivedVnd: number
  }
}

const NON_BILLABLE_STATUSES = new Set(['CANCELLED', 'REJECTED'])

const makePaymentReference = () => `SL${randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`

describe('Owner reports HTTP (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  const fixtureRestaurantIds: string[] = []
  const fixtureUserIds: string[] = []
  let tenantA: TenantFixture
  let tenantB: TenantFixture
  let datasetA: ReportDataset
  let datasetB: ReportDataset

  const http = () => request(app.getHttpServer())

  const createTenantFixture = async (label: string): Promise<TenantFixture> => {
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

  const createMenuDataset = async (tenant: TenantFixture, label: string): Promise<ReportDataset> => {
    const category = await prisma.menuCategory.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: `Danh mục báo cáo ${label} ${randomUUID().slice(0, 6)}`,
      },
    })
    const pho = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: `Phở bò ${label}`,
        priceVnd: 70_000,
        prepMinutes: 10,
      },
    })
    const tea = await prisma.menuItem.create({
      data: {
        restaurantId: tenant.restaurantId,
        categoryId: category.id,
        name: `Trà đá ${label}`,
        priceVnd: 5_000,
        prepMinutes: 1,
      },
    })
    const table = await prisma.diningTable.create({
      data: {
        restaurantId: tenant.restaurantId,
        name: `Bàn báo cáo ${label} ${randomUUID().slice(0, 6)}`,
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
      },
    })

    return {
      tableId: table.id,
      phoId: pho.id,
      teaId: tea.id,
    }
  }

  const createOrderItems = async (params: {
    tenant: TenantFixture
    sessionId: string
    tabId: string
    batchId: string
    createdAt: Date
    items: FixtureItemInput[]
  }) => {
    for (const item of params.items) {
      await prisma.orderItem.create({
        data: {
          restaurantId: params.tenant.restaurantId,
          sessionId: params.sessionId,
          tabId: params.tabId,
          batchId: params.batchId,
          menuItemId: item.menuItemId,
          nameSnapshot: item.nameSnapshot,
          unitPriceVnd: item.unitPriceVnd,
          quantity: item.quantity,
          optionSetKey: randomUUID().replaceAll('-', ''),
          status: item.status ?? 'SERVED',
          prepMinutes: 1,
          dueAt: new Date(params.createdAt.getTime() + 5 * 60_000),
          createdAt: params.createdAt,
        },
      })
    }
  }

  const createClosedSession = async (input: ClosedSessionInput) => {
    const openedAt = new Date(input.closedAt.getTime() - 30 * 60_000)
    const session = await prisma.session.create({
      data: {
        restaurantId: input.tenant.restaurantId,
        tableId: input.tableId,
        status: 'CLOSED',
        guestDisplayName: 'Khách báo cáo E2E',
        openedAt,
        openedByType: 'GUEST',
        closedAt: input.closedAt,
        closeReason: input.payment ? 'PAYMENT_CONFIRMED' : 'ABANDONED_UNPAID',
        closeSource: 'MANUAL',
        closedByMembershipId: input.tenant.membershipIds.employee,
      },
    })
    const tab = await prisma.billTab.create({
      data: {
        restaurantId: input.tenant.restaurantId,
        sessionId: session.id,
        number: 1,
        label: 'Nhóm 1',
        paymentReference: makePaymentReference(),
        status: 'CLOSED',
        openedByType: 'GUEST',
        openedAt,
        closedAt: input.closedAt,
        closeReason: input.payment ? 'PAYMENT_CONFIRMED' : 'ABANDONED_UNPAID',
        closeSource: 'MANUAL',
        closedByMembershipId: input.tenant.membershipIds.employee,
      },
    })
    const batch = await prisma.orderBatch.create({
      data: {
        restaurantId: input.tenant.restaurantId,
        sessionId: session.id,
        idempotencyKey: randomUUID(),
        createdAt: openedAt,
      },
    })

    await createOrderItems({
      tenant: input.tenant,
      sessionId: session.id,
      tabId: tab.id,
      batchId: batch.id,
      createdAt: openedAt,
      items: input.items,
    })

    if (input.payment) {
      const amountDueVnd = input.items
        .filter((item) => !NON_BILLABLE_STATUSES.has(item.status ?? 'SERVED'))
        .reduce((total, item) => total + item.unitPriceVnd * item.quantity, 0)

      await prisma.payment.create({
        data: {
          restaurantId: input.tenant.restaurantId,
          sessionId: session.id,
          tabId: tab.id,
          method: 'CASH',
          amountDueVnd,
          amountReceivedVnd: input.payment.amountReceivedVnd,
          reconciliation: input.payment.reconciliation,
          reconciliationNote: input.payment.reconciliation === 'EXACT' ? null : 'Chênh lệch kiểm thử báo cáo',
          confirmedAt: input.closedAt,
          confirmedByMembershipId: input.tenant.membershipIds.employee,
        },
      })
    }

    return session
  }

  const createOpenSession = async (tenant: TenantFixture, tableId: string, dataset: ReportDataset) => {
    const openedAt = new Date('2026-12-20T01:00:00.000Z')
    const session = await prisma.session.create({
      data: {
        restaurantId: tenant.restaurantId,
        tableId,
        status: 'OPEN',
        guestDisplayName: 'Khách đang phục vụ E2E',
        openedAt,
        openedByType: 'GUEST',
      },
    })
    const tab = await prisma.billTab.create({
      data: {
        restaurantId: tenant.restaurantId,
        sessionId: session.id,
        number: 1,
        label: 'Nhóm 1',
        paymentReference: makePaymentReference(),
        status: 'OPEN',
        openedByType: 'GUEST',
        openedAt,
      },
    })
    const batch = await prisma.orderBatch.create({
      data: {
        restaurantId: tenant.restaurantId,
        sessionId: session.id,
        idempotencyKey: randomUUID(),
        createdAt: openedAt,
      },
    })

    await createOrderItems({
      tenant,
      sessionId: session.id,
      tabId: tab.id,
      batchId: batch.id,
      createdAt: openedAt,
      items: [
        {
          menuItemId: dataset.phoId,
          nameSnapshot: 'Phở đang chờ',
          unitPriceVnd: 70_000,
          quantity: 2,
          status: 'PENDING',
        },
        {
          menuItemId: dataset.teaId,
          nameSnapshot: 'Trà đang chờ',
          unitPriceVnd: 5_000,
          quantity: 1,
          status: 'ACCEPTED',
        },
        {
          menuItemId: dataset.phoId,
          nameSnapshot: 'Phở đã xong',
          unitPriceVnd: 70_000,
          quantity: 1,
          status: 'READY',
        },
        {
          menuItemId: dataset.teaId,
          nameSnapshot: 'Trà đã huỷ',
          unitPriceVnd: 5_000,
          quantity: 4,
          status: 'CANCELLED',
        },
      ],
    })

    return session
  }

  const getReport = (token: string | undefined, from: string, to: string) => {
    const call = http().get('/reports/overview').query({ from, to })
    return token ? call.set({ Authorization: `Bearer ${token}` }) : call
  }

  const getReconciliation = (body: { reconciliation: Array<{ status: string }> }) =>
    Object.fromEntries(body.reconciliation.map((row) => [row.status, row]))

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.listen(0)
    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)

    tenantA = await createTenantFixture('reports-e2e-a')
    tenantB = await createTenantFixture('reports-e2e-b')
    datasetA = await createMenuDataset(tenantA, 'Quán A')
    datasetB = await createMenuDataset(tenantB, 'Quán B')

    // 23:59:59.999 on Dec 19 in Asia/Ho_Chi_Minh.
    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-19T16:59:59.999Z'),
      items: [
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 2,
        },
      ],
      payment: {
        reconciliation: 'EXACT',
        amountReceivedVnd: 10_000,
      },
    })

    // 00:00:00.000 on Dec 20 in Asia/Ho_Chi_Minh.
    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-19T17:00:00.000Z'),
      items: [
        {
          menuItemId: datasetA.phoId,
          nameSnapshot: 'Phở bò Quán A',
          unitPriceVnd: 70_000,
          quantity: 2,
        },
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 1,
        },
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 5,
          status: 'CANCELLED',
        },
        {
          menuItemId: datasetA.phoId,
          nameSnapshot: 'Phở bò Quán A',
          unitPriceVnd: 70_000,
          quantity: 3,
          status: 'REJECTED',
        },
      ],
      payment: {
        reconciliation: 'EXACT',
        amountReceivedVnd: 145_000,
      },
    })

    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-20T05:00:00.000Z'),
      items: [
        {
          menuItemId: datasetA.phoId,
          nameSnapshot: 'Phở bò Quán A',
          unitPriceVnd: 70_000,
          quantity: 1,
        },
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 2,
        },
      ],
      payment: {
        reconciliation: 'UNDERPAID',
        amountReceivedVnd: 75_000,
      },
    })

    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-20T02:00:00.000Z'),
      items: [
        {
          menuItemId: datasetA.phoId,
          nameSnapshot: 'Phở bò Quán A',
          unitPriceVnd: 70_000,
          quantity: 1,
        },
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 1,
          status: 'CANCELLED',
        },
      ],
    })

    // 23:59:59.999 on Dec 20 in Asia/Ho_Chi_Minh.
    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-20T16:59:59.999Z'),
      items: [
        {
          menuItemId: datasetA.teaId,
          nameSnapshot: 'Trà đá Quán A',
          unitPriceVnd: 5_000,
          quantity: 3,
        },
      ],
      payment: {
        reconciliation: 'OVERPAID',
        amountReceivedVnd: 20_000,
      },
    })

    // 00:00:00.000 on Dec 21 in Asia/Ho_Chi_Minh.
    await createClosedSession({
      tenant: tenantA,
      tableId: datasetA.tableId,
      closedAt: new Date('2026-12-20T17:00:00.000Z'),
      items: [
        {
          menuItemId: datasetA.phoId,
          nameSnapshot: 'Phở bò Quán A',
          unitPriceVnd: 70_000,
          quantity: 1,
        },
      ],
      payment: {
        reconciliation: 'EXACT',
        amountReceivedVnd: 70_000,
      },
    })

    await createOpenSession(tenantA, datasetA.tableId, datasetA)

    await createClosedSession({
      tenant: tenantB,
      tableId: datasetB.tableId,
      closedAt: new Date('2026-12-20T04:00:00.000Z'),
      items: [
        {
          menuItemId: datasetB.phoId,
          nameSnapshot: 'Phở bò Quán B',
          unitPriceVnd: 70_000,
          quantity: 1,
        },
      ],
      payment: {
        reconciliation: 'UNDERPAID',
        amountReceivedVnd: 65_000,
      },
    })
  })

  afterAll(async () => {
    if (prisma) {
      if (fixtureRestaurantIds.length > 0) {
        const where = {
          restaurantId: {
            in: fixtureRestaurantIds,
          },
        }

        await prisma.payment.deleteMany({ where })
        await prisma.sepayTransaction.deleteMany({ where })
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

  it('allows only owners to read reports', async () => {
    const unauthenticated = await getReport(undefined, '2026-12-20', '2026-12-20')
    expect(unauthenticated.status).toBe(401)

    const employee = await getReport(tenantA.tokens.employee, '2026-12-20', '2026-12-20')
    expect(employee.status).toBe(403)

    const kitchen = await getReport(tenantA.tokens.kitchen, '2026-12-20', '2026-12-20')
    expect(kitchen.status).toBe(403)

    const owner = await getReport(tenantA.tokens.owner, '2026-12-20', '2026-12-20')
    expect(owner.status).toBe(200)
    expect(owner.body.range).toEqual({
      from: '2026-12-20',
      to: '2026-12-20',
      timeZone: 'Asia/Ho_Chi_Minh',
    })
  })

  it('returns actual received revenue, reconciliation buckets, top dishes, and operational counts', async () => {
    const response = await getReport(tenantA.tokens.owner, '2026-12-20', '2026-12-20')
    expect(response.status).toBe(200)

    expect(response.body.summary).toEqual({
      revenueVnd: 240_000,
      paidSessionCount: 3,
      closedSessionCount: 4,
      averageRevenuePerPaidSessionVnd: 80_000,
      openSessionCount: 1,
      pendingItemCount: 3,
    })
    expect(response.body.dailyRevenue).toEqual([
      {
        date: '2026-12-20',
        revenueVnd: 240_000,
        paidSessionCount: 3,
      },
    ])
    expect(response.body.topDishes).toEqual([
      {
        menuItemId: datasetA.teaId,
        name: 'Trà đá Quán A',
        quantity: 6,
      },
      {
        menuItemId: datasetA.phoId,
        name: 'Phở bò Quán A',
        quantity: 4,
      },
    ])
    expect(response.body.reconciliation).toEqual([
      {
        status: 'EXACT',
        sessionCount: 1,
        amountDueVnd: 145_000,
        amountReceivedVnd: 145_000,
      },
      {
        status: 'UNDERPAID',
        sessionCount: 1,
        amountDueVnd: 80_000,
        amountReceivedVnd: 75_000,
      },
      {
        status: 'OVERPAID',
        sessionCount: 1,
        amountDueVnd: 15_000,
        amountReceivedVnd: 20_000,
      },
      {
        status: 'ABANDONED_UNPAID',
        sessionCount: 1,
        amountDueVnd: 70_000,
        amountReceivedVnd: 0,
      },
    ])
  })

  it('uses Asia/Ho_Chi_Minh day boundaries for payments and closed sessions', async () => {
    const response = await getReport(tenantA.tokens.owner, '2026-12-19', '2026-12-21')
    expect(response.status).toBe(200)

    expect(response.body.dailyRevenue).toEqual([
      {
        date: '2026-12-19',
        revenueVnd: 10_000,
        paidSessionCount: 1,
      },
      {
        date: '2026-12-20',
        revenueVnd: 240_000,
        paidSessionCount: 3,
      },
      {
        date: '2026-12-21',
        revenueVnd: 70_000,
        paidSessionCount: 1,
      },
    ])
    expect(response.body.summary).toMatchObject({
      revenueVnd: 320_000,
      paidSessionCount: 5,
      closedSessionCount: 6,
      averageRevenuePerPaidSessionVnd: 64_000,
    })
  })

  it('isolates reports by restaurant', async () => {
    const response = await getReport(tenantB.tokens.owner, '2026-12-20', '2026-12-20')
    expect(response.status).toBe(200)
    expect(response.body.summary).toMatchObject({
      revenueVnd: 65_000,
      paidSessionCount: 1,
      closedSessionCount: 1,
      averageRevenuePerPaidSessionVnd: 65_000,
      openSessionCount: 0,
      pendingItemCount: 0,
    })
    expect(response.body.dailyRevenue).toEqual([
      {
        date: '2026-12-20',
        revenueVnd: 65_000,
        paidSessionCount: 1,
      },
    ])
    expect(response.body.topDishes).toEqual([
      {
        menuItemId: datasetB.phoId,
        name: 'Phở bò Quán B',
        quantity: 1,
      },
    ])
    expect(getReconciliation(response.body).UNDERPAID).toMatchObject({
      sessionCount: 1,
      amountDueVnd: 70_000,
      amountReceivedVnd: 65_000,
    })
  })

  it('returns zeroed report sections for an empty range', async () => {
    const response = await getReport(tenantA.tokens.owner, '2020-01-01', '2020-01-01')
    expect(response.status).toBe(200)
    expect(response.body.summary).toEqual({
      revenueVnd: 0,
      paidSessionCount: 0,
      closedSessionCount: 0,
      averageRevenuePerPaidSessionVnd: 0,
      openSessionCount: 1,
      pendingItemCount: 3,
    })
    expect(response.body.dailyRevenue).toEqual([
      {
        date: '2020-01-01',
        revenueVnd: 0,
        paidSessionCount: 0,
      },
    ])
    expect(response.body.topDishes).toEqual([])
    expect(
      response.body.reconciliation.every(
        (row: { sessionCount: number; amountDueVnd: number; amountReceivedVnd: number }) =>
          row.sessionCount === 0 && row.amountDueVnd === 0 && row.amountReceivedVnd === 0,
      ),
    ).toBe(true)
  })

  it('rejects missing, malformed, or reversed date ranges', async () => {
    const missing = await http()
      .get('/reports/overview')
      .set({ Authorization: `Bearer ${tenantA.tokens.owner}` })
    expect(missing.status).toBe(422)

    const malformed = await getReport(tenantA.tokens.owner, '2026-02-30', '2026-03-01')
    expect(malformed.status).toBe(422)

    const reversed = await getReport(tenantA.tokens.owner, '2026-12-21', '2026-12-20')
    expect(reversed.status).toBe(422)
  })
})
