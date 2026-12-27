import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(90_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run guardrails e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

interface LimitInput {
  maxTables: number
  maxMenuItems: number
  maxStaff: number
}

describe('Audit logs and usage limits guardrails HTTP (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  const fixtureRestaurantIds: string[] = []
  const fixtureUserIds: string[] = []

  const http = () => request(app.getHttpServer())

  const auth = (tenant: TenantFixture, role: RoleKey) => ({
    Authorization: `Bearer ${tenant.tokens[role]}`,
  })

  const createTenantFixture = async (label: string, limits?: LimitInput): Promise<TenantFixture> => {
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
      data: { restaurantId, sessionWarningMinutes: 90 },
    })

    if (limits) {
      await prisma.restaurantLimit.create({
        data: {
          restaurantId,
          ...limits,
        },
      })
    }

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

  const createCategory = async (restaurantId: string, name: string) => {
    return prisma.menuCategory.create({
      data: {
        restaurantId,
        name,
      },
    })
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.listen(0)
    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)
  })

  afterAll(async () => {
    if (prisma) {
      if (fixtureRestaurantIds.length > 0) {
        const where = {
          restaurantId: {
            in: fixtureRestaurantIds,
          },
        }

        await prisma.auditLog.deleteMany({ where })
        await prisma.orderItemTabMove.deleteMany({ where })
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
        await prisma.billTab.deleteMany({ where })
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

  it('allows only owners to read limits and usage, using defaults and tenant scoped counts', async () => {
    const tenantA = await createTenantFixture('limits-a')
    const tenantB = await createTenantFixture('limits-b', {
      maxTables: 5,
      maxMenuItems: 7,
      maxStaff: 3,
    })
    const categoryA = await createCategory(tenantA.restaurantId, 'Danh mục limits A')
    const categoryB = await createCategory(tenantB.restaurantId, 'Danh mục limits B')

    await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: categoryA.id,
        name: 'Món active A',
        priceVnd: 10_000,
        prepMinutes: 2,
        status: 'ACTIVE',
      },
    })
    await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: categoryA.id,
        name: 'Món sold out A',
        priceVnd: 10_000,
        prepMinutes: 2,
        status: 'SOLD_OUT',
      },
    })
    await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: categoryA.id,
        name: 'Món hidden A',
        priceVnd: 10_000,
        prepMinutes: 2,
        status: 'HIDDEN',
      },
    })
    await prisma.diningTable.create({
      data: {
        restaurantId: tenantA.restaurantId,
        name: 'Bàn active A',
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
        status: 'ACTIVE',
      },
    })
    await prisma.diningTable.create({
      data: {
        restaurantId: tenantA.restaurantId,
        name: 'Bàn inactive A',
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
        status: 'INACTIVE',
      },
    })
    await prisma.menuItem.create({
      data: {
        restaurantId: tenantB.restaurantId,
        categoryId: categoryB.id,
        name: 'Món B',
        priceVnd: 20_000,
        prepMinutes: 3,
        status: 'ACTIVE',
      },
    })
    await prisma.diningTable.create({
      data: {
        restaurantId: tenantB.restaurantId,
        name: 'Bàn active B',
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
        status: 'ACTIVE',
      },
    })

    const unauthenticated = await http().get('/settings/limits')
    expect(unauthenticated.status).toBe(401)

    const employee = await http().get('/settings/limits').set(auth(tenantA, 'employee'))
    expect(employee.status).toBe(403)

    const kitchen = await http().get('/settings/limits').set(auth(tenantA, 'kitchen'))
    expect(kitchen.status).toBe(403)

    const ownerA = await http().get('/settings/limits').set(auth(tenantA, 'owner'))
    expect(ownerA.status).toBe(200)
    expect(ownerA.body).toEqual({
      limits: {
        maxTables: 30,
        maxMenuItems: 60,
        maxStaff: 8,
        usedTables: 1,
        usedMenuItems: 2,
        usedStaff: 2,
      },
    })

    const ownerB = await http().get('/settings/limits').set(auth(tenantB, 'owner'))
    expect(ownerB.status).toBe(200)
    expect(ownerB.body).toEqual({
      limits: {
        maxTables: 5,
        maxMenuItems: 7,
        maxStaff: 3,
        usedTables: 1,
        usedMenuItems: 1,
        usedStaff: 2,
      },
    })
  })

  it('enforces table quotas on create and reactivation with concrete messages', async () => {
    const tenant = await createTenantFixture('quota-tables', {
      maxTables: 1,
      maxMenuItems: 10,
      maxStaff: 8,
    })

    const first = await http().post('/tables').set(auth(tenant, 'employee')).send({
      name: 'Bàn quota 1',
      capacity: 4,
    })
    expect(first.status).toBe(201)
    const activeTableId = first.body.id as string

    const blockedCreate = await http().post('/tables').set(auth(tenant, 'owner')).send({
      name: 'Bàn quota 2',
      capacity: 4,
    })
    expect(blockedCreate.status).toBe(409)
    expect(blockedCreate.body).toMatchObject({ code: 'Error.TableLimitExceeded' })
    expect(blockedCreate.body.message).toContain('1 bàn')

    const inactiveCreate = await http().post('/tables').set(auth(tenant, 'owner')).send({
      name: 'Bàn quota tạm ngưng',
      capacity: 2,
      status: 'INACTIVE',
    })
    expect(inactiveCreate.status).toBe(201)
    const inactiveTableId = inactiveCreate.body.id as string

    const blockedReactivation = await http()
      .patch(`/tables/${inactiveTableId}`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'ACTIVE' })
    expect(blockedReactivation.status).toBe(409)
    expect(blockedReactivation.body.message).toContain('1 bàn')

    const deactivate = await http()
      .patch(`/tables/${activeTableId}`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'INACTIVE' })
    expect(deactivate.status).toBe(200)

    const reactivated = await http()
      .patch(`/tables/${inactiveTableId}`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'ACTIVE' })
    expect(reactivated.status).toBe(200)
    expect(reactivated.body.status).toBe('ACTIVE')

    const limits = await http().get('/settings/limits').set(auth(tenant, 'owner'))
    expect(limits.body.limits.usedTables).toBe(1)
  })

  it('enforces menu item quotas for active and sold-out items, excluding hidden items until reactivation', async () => {
    const tenant = await createTenantFixture('quota-menu', {
      maxTables: 10,
      maxMenuItems: 1,
      maxStaff: 8,
    })
    const category = await createCategory(tenant.restaurantId, 'Danh mục quota')

    const first = await http().post('/menu/items').set(auth(tenant, 'employee')).send({
      categoryId: category.id,
      name: 'Món quota 1',
      priceVnd: 30_000,
      prepMinutes: 5,
    })
    expect(first.status).toBe(201)
    const activeItemId = first.body.id as string

    const blockedCreate = await http().post('/menu/items').set(auth(tenant, 'owner')).send({
      categoryId: category.id,
      name: 'Món quota 2',
      priceVnd: 30_000,
      prepMinutes: 5,
    })
    expect(blockedCreate.status).toBe(409)
    expect(blockedCreate.body).toMatchObject({ code: 'Error.MenuItemLimitExceeded' })
    expect(blockedCreate.body.message).toContain('1 món')

    const hiddenCreate = await http().post('/menu/items').set(auth(tenant, 'owner')).send({
      categoryId: category.id,
      name: 'Món quota ẩn',
      priceVnd: 25_000,
      prepMinutes: 4,
      status: 'HIDDEN',
    })
    expect(hiddenCreate.status).toBe(201)
    const hiddenItemId = hiddenCreate.body.id as string

    const blockedActive = await http()
      .patch(`/menu/items/${hiddenItemId}/status`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'ACTIVE' })
    expect(blockedActive.status).toBe(409)
    expect(blockedActive.body.message).toContain('1 món')

    const blockedSoldOut = await http()
      .patch(`/menu/items/${hiddenItemId}/status`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'SOLD_OUT' })
    expect(blockedSoldOut.status).toBe(409)
    expect(blockedSoldOut.body.message).toContain('1 món')

    const hideActive = await http()
      .patch(`/menu/items/${activeItemId}/status`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'HIDDEN' })
    expect(hideActive.status).toBe(200)

    const activated = await http()
      .patch(`/menu/items/${hiddenItemId}/status`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'SOLD_OUT' })
    expect(activated.status).toBe(200)
    expect(activated.body.status).toBe('SOLD_OUT')

    const limits = await http().get('/settings/limits').set(auth(tenant, 'owner'))
    expect(limits.body.limits.usedMenuItems).toBe(1)
  })

  it('serializes concurrent creates so only one request passes the quota boundary', async () => {
    const tenant = await createTenantFixture('quota-race', {
      maxTables: 1,
      maxMenuItems: 1,
      maxStaff: 8,
    })
    const category = await createCategory(tenant.restaurantId, 'Danh mục race')

    const tableResponses = await Promise.all([
      http().post('/tables').set(auth(tenant, 'owner')).send({ name: 'Bàn race 1', capacity: 4 }),
      http().post('/tables').set(auth(tenant, 'owner')).send({ name: 'Bàn race 2', capacity: 4 }),
    ])
    expect(tableResponses.map((response) => response.status).sort()).toEqual([201, 409])

    const menuResponses = await Promise.all([
      http().post('/menu/items').set(auth(tenant, 'owner')).send({
        categoryId: category.id,
        name: 'Món race 1',
        priceVnd: 20_000,
        prepMinutes: 2,
      }),
      http().post('/menu/items').set(auth(tenant, 'owner')).send({
        categoryId: category.id,
        name: 'Món race 2',
        priceVnd: 20_000,
        prepMinutes: 2,
      }),
    ])
    expect(menuResponses.map((response) => response.status).sort()).toEqual([201, 409])

    const [activeTables, activeMenuItems, tableAuditLogs, menuAuditLogs] = await Promise.all([
      prisma.diningTable.count({ where: { restaurantId: tenant.restaurantId, status: 'ACTIVE' } }),
      prisma.menuItem.count({ where: { restaurantId: tenant.restaurantId, status: { not: 'HIDDEN' } } }),
      prisma.auditLog.count({ where: { restaurantId: tenant.restaurantId, entityType: 'DINING_TABLE' } }),
      prisma.auditLog.count({ where: { restaurantId: tenant.restaurantId, entityType: 'MENU_ITEM' } }),
    ])

    expect(activeTables).toBe(1)
    expect(activeMenuItems).toBe(1)
    expect(tableAuditLogs).toBe(1)
    expect(menuAuditLogs).toBe(1)
  })

  it('serializes table updates and guest session opening without lock conflicts', async () => {
    const tenant = await createTenantFixture('lock-order', {
      maxTables: 2,
      maxMenuItems: 10,
      maxStaff: 8,
    })
    const tableResponse = await http().post('/tables').set(auth(tenant, 'owner')).send({
      name: 'Bàn lock',
      capacity: 4,
    })
    expect(tableResponse.status).toBe(201)
    const tableId = tableResponse.body.id as string
    const qrToken = tableResponse.body.qrToken as string

    const [updateResponse, openSessionResponse] = await Promise.all([
      http().patch(`/tables/${tableId}`).set(auth(tenant, 'owner')).send({
        name: 'Bàn lock mới',
        capacity: 6,
      }),
      http().post(`/guest/tables/${qrToken}/tabs`).send({
        label: 'Khách lock',
      }),
    ])

    expect(updateResponse.status).toBe(200)
    expect(updateResponse.body.name).toBe('Bàn lock mới')
    expect(openSessionResponse.status).toBe(200)

    const [storedTable, openSession] = await Promise.all([
      prisma.diningTable.findUniqueOrThrow({ where: { id: tableId } }),
      prisma.session.findFirst({
        where: {
          tableId,
          status: 'OPEN',
        },
        select: { id: true },
      }),
    ])
    expect(storedTable.name).toBe('Bàn lock mới')
    expect(openSession).not.toBeNull()
    expect(await prisma.billTab.count({ where: { sessionId: openSession?.id } })).toBe(1)
  })

  it('records menu, option and table audits with actor and before/after values in the mutation transaction', async () => {
    const tenant = await createTenantFixture('audit-write')
    const otherTenant = await createTenantFixture('audit-other')
    const category = await createCategory(tenant.restaurantId, 'Danh mục audit')

    const itemCreate = await http().post('/menu/items').set(auth(tenant, 'employee')).send({
      categoryId: category.id,
      name: 'Phở audit',
      description: 'Món nền',
      priceVnd: 70_000,
      prepMinutes: 10,
    })
    expect(itemCreate.status).toBe(201)
    const itemId = itemCreate.body.id as string

    const itemUpdate = await http()
      .patch(`/menu/items/${itemId}`)
      .set(auth(tenant, 'owner'))
      .send({ name: 'Phở audit mới', priceVnd: 75_000 })
    expect(itemUpdate.status).toBe(200)

    const itemStatus = await http()
      .patch(`/menu/items/${itemId}/status`)
      .set(auth(tenant, 'owner'))
      .send({ status: 'HIDDEN' })
    expect(itemStatus.status).toBe(200)

    const optionCreate = await http()
      .post(`/menu/items/${itemId}/options`)
      .set(auth(tenant, 'employee'))
      .send({ name: 'Ít hành', isActive: true })
    expect(optionCreate.status).toBe(201)
    const optionId = optionCreate.body.id as string

    const optionUpdate = await http()
      .patch(`/menu/options/${optionId}`)
      .set(auth(tenant, 'owner'))
      .send({ isActive: false })
    expect(optionUpdate.status).toBe(200)

    const optionDelete = await http().delete(`/menu/options/${optionId}`).set(auth(tenant, 'owner'))
    expect(optionDelete.status).toBe(200)

    const tableCreate = await http().post('/tables').set(auth(tenant, 'employee')).send({
      name: 'Bàn audit',
      capacity: 4,
    })
    expect(tableCreate.status).toBe(201)
    const tableId = tableCreate.body.id as string

    const tableUpdate = await http()
      .patch(`/tables/${tableId}`)
      .set(auth(tenant, 'owner'))
      .send({ name: 'Bàn audit mới', capacity: 6 })
    expect(tableUpdate.status).toBe(200)

    const tableStatus = await http().patch(`/tables/${tableId}`).set(auth(tenant, 'owner')).send({ status: 'INACTIVE' })
    expect(tableStatus.status).toBe(200)

    const itemLogsResponse = await http()
      .get('/audit-logs')
      .query({ entityId: itemId, limit: 50 })
      .set(auth(tenant, 'owner'))
    expect(itemLogsResponse.status).toBe(200)
    expect(itemLogsResponse.body.logs).toHaveLength(3)

    const [itemStatusLog, itemUpdateLog, itemCreateLog] = itemLogsResponse.body.logs as Array<{
      action: string
      actorName: string
      actorRole: string
      oldValues: Record<string, unknown> | null
      newValues: Record<string, unknown> | null
      entityType: string
      entityId: string
    }>
    expect(itemStatusLog).toMatchObject({
      action: 'STATUS_CHANGE',
      actorName: 'audit-write owner',
      actorRole: 'OWNER',
      entityType: 'MENU_ITEM',
      entityId: itemId,
      oldValues: { status: 'ACTIVE' },
      newValues: { status: 'HIDDEN' },
    })
    expect(itemUpdateLog?.action).toBe('UPDATE')
    expect(itemUpdateLog?.actorRole).toBe('OWNER')
    expect(itemUpdateLog?.oldValues).toMatchObject({
      name: 'Phở audit',
      priceVnd: 70_000,
      categoryName: 'Danh mục audit',
    })
    expect(itemUpdateLog?.newValues).toMatchObject({
      name: 'Phở audit mới',
      priceVnd: 75_000,
      categoryName: 'Danh mục audit',
    })
    expect(itemCreateLog).toMatchObject({
      action: 'CREATE',
      actorName: 'audit-write employee',
      actorRole: 'EMPLOYEE',
      entityType: 'MENU_ITEM',
      entityId: itemId,
      oldValues: null,
      newValues: {
        name: 'Phở audit',
        priceVnd: 70_000,
        prepMinutes: 10,
        description: 'Món nền',
        status: 'ACTIVE',
      },
    })

    const tableLogsResponse = await http()
      .get('/audit-logs')
      .query({ entityId: tableId, limit: 50 })
      .set(auth(tenant, 'owner'))
    expect(tableLogsResponse.status).toBe(200)
    expect(tableLogsResponse.body.logs).toHaveLength(3)
    const [tableStatusLog, tableUpdateLog, tableCreateLog] = tableLogsResponse.body.logs as Array<{
      action: string
      actorName: string
      actorRole: string
      oldValues: Record<string, unknown> | null
      newValues: Record<string, unknown> | null
    }>
    expect(tableStatusLog).toMatchObject({
      action: 'STATUS_CHANGE',
      oldValues: {
        name: 'Bàn audit mới',
        capacity: 6,
        status: 'ACTIVE',
      },
      newValues: {
        name: 'Bàn audit mới',
        capacity: 6,
        status: 'INACTIVE',
      },
    })
    expect(tableUpdateLog).toMatchObject({
      action: 'UPDATE',
      oldValues: {
        name: 'Bàn audit',
        capacity: 4,
        status: 'ACTIVE',
      },
      newValues: {
        name: 'Bàn audit mới',
        capacity: 6,
        status: 'ACTIVE',
      },
    })
    expect(tableCreateLog).toMatchObject({
      action: 'CREATE',
      actorName: 'audit-write employee',
      actorRole: 'EMPLOYEE',
      oldValues: null,
      newValues: {
        name: 'Bàn audit',
        capacity: 4,
        status: 'ACTIVE',
      },
    })

    const optionLogsResponse = await http()
      .get('/audit-logs')
      .query({ entityType: 'MENU_OPTION', limit: 50 })
      .set(auth(tenant, 'owner'))
    expect(optionLogsResponse.status).toBe(200)
    expect(optionLogsResponse.body.logs).toHaveLength(3)
    expect(optionLogsResponse.body.logs[0]).toMatchObject({
      action: 'UPDATE',
      entityId: optionId,
      oldValues: {
        name: 'Ít hành',
        isActive: false,
        sortOrder: 0,
      },
      newValues: null,
    })
    expect(optionLogsResponse.body.logs[1]).toMatchObject({
      action: 'STATUS_CHANGE',
      entityId: optionId,
      oldValues: { isActive: true },
      newValues: { isActive: false },
    })
    expect(optionLogsResponse.body.logs[2]).toMatchObject({
      action: 'CREATE',
      entityId: optionId,
      oldValues: null,
      newValues: {
        name: 'Ít hành',
        isActive: true,
        sortOrder: 0,
      },
    })

    const unauthenticated = await http().get('/audit-logs')
    expect(unauthenticated.status).toBe(401)

    const employee = await http().get('/audit-logs').set(auth(tenant, 'employee'))
    expect(employee.status).toBe(403)

    const kitchen = await http().get('/audit-logs').set(auth(tenant, 'kitchen'))
    expect(kitchen.status).toBe(403)

    const otherOwner = await http().get('/audit-logs').set(auth(otherTenant, 'owner'))
    expect(otherOwner.status).toBe(200)
    expect(otherOwner.body.logs).toEqual([])

    const malformedLimit = await http().get('/audit-logs').query({ limit: 101 }).set(auth(tenant, 'owner'))
    expect(malformedLimit.status).toBe(422)
  })

  it('manages staff accounts with role checks, staff quotas, audits, password rotation and self guards', async () => {
    const tenant = await createTenantFixture('accounts', {
      maxTables: 5,
      maxMenuItems: 10,
      maxStaff: 2,
    })
    const otherTenant = await createTenantFixture('accounts-other', {
      maxTables: 5,
      maxMenuItems: 10,
      maxStaff: 5,
    })
    const ownerAuth = auth(tenant, 'owner')

    expect((await http().get('/accounts')).status).toBe(401)
    expect((await http().get('/accounts').set(auth(tenant, 'employee'))).status).toBe(403)
    expect((await http().get('/accounts').set(auth(tenant, 'kitchen'))).status).toBe(403)

    const listResponse = await http().get('/accounts').set(ownerAuth)
    expect(listResponse.status).toBe(200)
    expect(listResponse.body.accounts).toHaveLength(3)
    expect(listResponse.body.accounts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: tenant.membershipIds.owner,
          email: tenant.emails.owner,
          role: 'OWNER',
          status: 'ACTIVE',
        }),
        expect.objectContaining({
          id: tenant.membershipIds.employee,
          role: 'EMPLOYEE',
          status: 'ACTIVE',
        }),
        expect.objectContaining({
          id: tenant.membershipIds.kitchen,
          role: 'KITCHEN',
          status: 'ACTIVE',
        }),
      ]),
    )

    const otherListResponse = await http().get('/accounts').set(auth(otherTenant, 'owner'))
    expect(otherListResponse.status).toBe(200)
    expect(otherListResponse.body.accounts).toHaveLength(3)

    const blockedCreate = await http()
      .post('/accounts')
      .set(ownerAuth)
      .send({
        displayName: 'Nhân viên vượt hạn mức',
        email: `blocked-employee-${randomUUID()}@seatly.local`,
        password: 'secret123',
        role: 'EMPLOYEE',
      })
    expect(blockedCreate.status).toBe(409)
    expect(blockedCreate.body).toMatchObject({ code: 'Error.StaffLimitExceeded' })
    expect(blockedCreate.body.message).toContain('2 nhân viên')

    const blockedOwnerCreate = await http()
      .post('/accounts')
      .set(ownerAuth)
      .send({
        displayName: 'Chủ quán phụ',
        email: `co-owner-${randomUUID()}@seatly.local`,
        password: 'secret123',
        role: 'OWNER',
      })
    expect(blockedOwnerCreate.status).toBe(409)
    expect(blockedOwnerCreate.body.message).toBe('Error.OwnerAlreadyExists')

    const deactivateEmployee = await http()
      .patch(`/accounts/${tenant.membershipIds.employee}`)
      .set(ownerAuth)
      .send({ status: 'INACTIVE' })
    expect(deactivateEmployee.status).toBe(200)
    expect(deactivateEmployee.body.status).toBe('INACTIVE')

    const duplicateEmail = await http().post('/accounts').set(ownerAuth).send({
      displayName: 'Email trùng',
      email: tenant.emails.employee,
      password: 'secret123',
      role: 'EMPLOYEE',
    })
    expect(duplicateEmail.status).toBe(409)
    expect(duplicateEmail.body.message).toBe('Error.EmailAlreadyExists')

    const inactiveLogin = await http()
      .post('/auth/login')
      .send({ email: tenant.emails.employee, password: seedPassword })
    expect(inactiveLogin.status).toBe(403)
    expect(inactiveLogin.body.message).toBe('Error.InactiveMembership')

    const employeeEmail = `new-employee-${randomUUID()}@seatly.local`
    const createdAvatarUrl = 'https://demo.ufs.sh/f/employee-create.png'
    const createEmployee = await http().post('/accounts').set(ownerAuth).send({
      displayName: 'Nhân viên mới',
      email: employeeEmail,
      avatarUrl: createdAvatarUrl,
      password: 'secret123',
      role: 'EMPLOYEE',
    })
    expect(createEmployee.status).toBe(201)
    expect(createEmployee.body).toMatchObject({
      displayName: 'Nhân viên mới',
      email: employeeEmail,
      avatarUrl: createdAvatarUrl,
      role: 'EMPLOYEE',
      status: 'ACTIVE',
    })
    const employeeMembershipId = createEmployee.body.id as string
    fixtureUserIds.push(createEmployee.body.userId as string)

    const blockedReactivation = await http()
      .patch(`/accounts/${tenant.membershipIds.employee}`)
      .set(ownerAuth)
      .send({ status: 'ACTIVE' })
    expect(blockedReactivation.status).toBe(409)
    expect(blockedReactivation.body).toMatchObject({ code: 'Error.StaffLimitExceeded' })

    const employeeLogin = await http().post('/auth/login').send({ email: employeeEmail, password: 'secret123' })
    expect(employeeLogin.status).toBe(200)
    const employeeRefreshToken = employeeLogin.body.refreshToken as string
    const employeeAccessAuth = { Authorization: `Bearer ${employeeLogin.body.accessToken as string}` }
    expect((await http().get('/accounts').set(employeeAccessAuth)).status).toBe(403)

    const blockedOwnerPromotion = await http()
      .patch(`/accounts/${employeeMembershipId}`)
      .set(ownerAuth)
      .send({ role: 'OWNER' })
    expect(blockedOwnerPromotion.status).toBe(409)
    expect(blockedOwnerPromotion.body.message).toBe('Error.OwnerAlreadyExists')

    const updatedEmail = `updated-employee-${randomUUID()}@seatly.local`
    const updatedAvatarUrl = 'https://demo.ufs.sh/f/employee-update.png'
    const updateEmployee = await http().patch(`/accounts/${employeeMembershipId}`).set(ownerAuth).send({
      displayName: 'Nhân viên cập nhật',
      email: updatedEmail,
      avatarUrl: updatedAvatarUrl,
      role: 'KITCHEN',
      password: 'newsecret123',
    })
    expect(updateEmployee.status).toBe(200)
    expect(updateEmployee.body).toMatchObject({
      displayName: 'Nhân viên cập nhật',
      email: updatedEmail,
      avatarUrl: updatedAvatarUrl,
      role: 'KITCHEN',
    })

    const invalidAvatar = await http()
      .patch(`/accounts/${employeeMembershipId}`)
      .set(ownerAuth)
      .send({ avatarUrl: 'https://example.com/avatar.png' })
    expect(invalidAvatar.status).toBe(422)

    const oldPasswordLogin = await http().post('/auth/login').send({ email: employeeEmail, password: 'secret123' })
    expect(oldPasswordLogin.status).toBe(401)

    const revokedRefresh = await http().post('/auth/refresh-token').send({ refreshToken: employeeRefreshToken })
    expect(revokedRefresh.status).toBe(401)
    expect(revokedRefresh.body.message).toBe('Error.InvalidRefreshToken')

    const newPasswordLogin = await http().post('/auth/login').send({ email: updatedEmail, password: 'newsecret123' })
    expect(newPasswordLogin.status).toBe(200)

    const accountLogsResponse = await http()
      .get('/audit-logs')
      .query({ entityId: employeeMembershipId, limit: 50 })
      .set(ownerAuth)
    expect(accountLogsResponse.status).toBe(200)
    expect(accountLogsResponse.body.logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'CREATE',
          actorRole: 'OWNER',
          entityType: 'MEMBERSHIP',
          oldValues: null,
          newValues: expect.objectContaining({
            name: 'Nhân viên mới',
            email: employeeEmail,
            avatarUrl: createdAvatarUrl,
            role: 'EMPLOYEE',
            status: 'ACTIVE',
          }),
        }),
        expect.objectContaining({
          action: 'UPDATE',
          actorRole: 'OWNER',
          entityType: 'MEMBERSHIP',
          oldValues: expect.objectContaining({
            name: 'Nhân viên mới',
            avatarUrl: createdAvatarUrl,
            role: 'EMPLOYEE',
          }),
          newValues: expect.objectContaining({
            name: 'Nhân viên cập nhật',
            email: updatedEmail,
            avatarUrl: updatedAvatarUrl,
            role: 'KITCHEN',
          }),
        }),
      ]),
    )

    const selfDeactivate = await http()
      .patch(`/accounts/${tenant.membershipIds.owner}`)
      .set(ownerAuth)
      .send({ status: 'INACTIVE' })
    expect(selfDeactivate.status).toBe(409)
    expect(selfDeactivate.body.message).toBe('Error.CannotModifyOwnAccess')

    const selfRoleChange = await http()
      .patch(`/accounts/${tenant.membershipIds.owner}`)
      .set(ownerAuth)
      .send({ role: 'EMPLOYEE' })
    expect(selfRoleChange.status).toBe(409)
    expect(selfRoleChange.body.message).toBe('Error.CannotModifyOwnAccess')

    const selfProfileUpdate = await http()
      .patch(`/accounts/${tenant.membershipIds.owner}`)
      .set(ownerAuth)
      .send({ displayName: 'Chủ quán chính' })
    expect(selfProfileUpdate.status).toBe(200)
    expect(selfProfileUpdate.body.displayName).toBe('Chủ quán chính')

    const crossTenantUpdate = await http()
      .patch(`/accounts/${employeeMembershipId}`)
      .set(auth(otherTenant, 'owner'))
      .send({ displayName: 'Hack' })
    expect(crossTenantUpdate.status).toBe(404)
    expect(crossTenantUpdate.body.message).toBe('Error.AccountNotFound')

    const deactivateNewEmployee = await http()
      .patch(`/accounts/${employeeMembershipId}`)
      .set(ownerAuth)
      .send({ status: 'INACTIVE' })
    expect(deactivateNewEmployee.status).toBe(200)
    const reactivateNewEmployee = await http()
      .patch(`/accounts/${employeeMembershipId}`)
      .set(ownerAuth)
      .send({ status: 'ACTIVE' })
    expect(reactivateNewEmployee.status).toBe(200)
    expect(reactivateNewEmployee.body.status).toBe('ACTIVE')

    const statusLogsResponse = await http()
      .get('/audit-logs')
      .query({ entityId: employeeMembershipId, limit: 50 })
      .set(ownerAuth)
    expect(statusLogsResponse.status).toBe(200)
    expect(statusLogsResponse.body.logs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'STATUS_CHANGE',
          oldValues: expect.objectContaining({ status: 'ACTIVE' }),
          newValues: expect.objectContaining({ status: 'INACTIVE' }),
        }),
        expect.objectContaining({
          action: 'STATUS_CHANGE',
          oldValues: expect.objectContaining({ status: 'INACTIVE' }),
          newValues: expect.objectContaining({ status: 'ACTIVE' }),
        }),
      ]),
    )
  })
})
