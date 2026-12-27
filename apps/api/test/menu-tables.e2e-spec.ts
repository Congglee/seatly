import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'

jest.setTimeout(45_000)

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run menu/table e2e tests')
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantFixture {
  restaurantId: string
  emails: Record<RoleKey, string>
  userIds: Record<RoleKey, string>
  membershipIds: Record<RoleKey, string>
  tokens: Partial<Record<RoleKey, string>>
}

describe('Menu, tables, QR and guest sessions HTTP (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  const fixtureRestaurantIds: string[] = []
  const fixtureUserIds: string[] = []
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
      data: { restaurantId, sessionWarningMinutes: 90 },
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
      const response = await http().post('/auth/login').send({ email: emails[key], password: seedPassword })

      if (response.status !== 200) {
        throw new Error(`Unable to login ${label} ${key}: ${response.status}`)
      }

      tokens[key] = response.body.accessToken as string
    }

    return fixture
  }

  const createTable = async (restaurantId: string, name: string, overrides: Record<string, unknown> = {}) => {
    return prisma.diningTable.create({
      data: {
        restaurantId,
        name,
        capacity: 4,
        qrToken: randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),
        ...overrides,
      },
    })
  }

  const createCategoryAndItem = async (restaurantId: string, suffix: string) => {
    const category = await prisma.menuCategory.create({
      data: { restaurantId, name: `Category ${suffix}` },
    })
    const item = await prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: category.id,
        name: `Item ${suffix}`,
        priceVnd: 45_000,
        prepMinutes: 5,
      },
    })
    return { category, item }
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)

    tenantA = await createTenantFixture('m2-e2e-a')
    tenantB = await createTenantFixture('m2-e2e-b')
  })

  afterAll(async () => {
    if (prisma) {
      if (fixtureUserIds.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { userId: { in: fixtureUserIds } } })
      }

      if (fixtureRestaurantIds.length > 0) {
        await prisma.auditLog.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.orderItemTabMove.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.orderItemStatusHistory.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.orderItemOption.deleteMany({
          where: {
            orderItem: {
              restaurantId: { in: fixtureRestaurantIds },
            },
          },
        })
        await prisma.orderItem.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.orderBatch.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.billTab.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.sessionTableMove.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.session.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.menuOption.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.menuItem.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.menuCategory.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.diningTable.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.restaurantSetting.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
        await prisma.membership.deleteMany({ where: { restaurantId: { in: fixtureRestaurantIds } } })
      }

      if (fixtureUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: fixtureUserIds } } })
      }

      if (fixtureRestaurantIds.length > 0) {
        await prisma.restaurant.deleteMany({ where: { id: { in: fixtureRestaurantIds } } })
      }
    }

    if (app) {
      await app.close()
    }
  })

  it('creates categories, items and flat options with tenant-scoped CRUD and category delete guard', async () => {
    const createCategoryResponse = await http()
      .post('/menu/categories')
      .set(auth(tenantA, 'employee'))
      .send({ name: 'Khai vị E2E' })

    expect(createCategoryResponse.status).toBe(201)
    expect(createCategoryResponse.body.name).toBe('Khai vị E2E')
    const categoryId = createCategoryResponse.body.id as string

    const createItemResponse = await http().post('/menu/items').set(auth(tenantA, 'employee')).send({
      categoryId,
      name: 'Gỏi cuốn E2E',
      description: 'Món khai vị',
      imageUrl: 'https://images.unsplash.com/photo-example',
      priceVnd: 45_000,
      prepMinutes: 5,
    })

    expect(createItemResponse.status).toBe(201)
    expect(createItemResponse.body).toMatchObject({
      categoryId,
      categoryName: 'Khai vị E2E',
      name: 'Gỏi cuốn E2E',
      priceVnd: 45_000,
      prepMinutes: 5,
      status: 'ACTIVE',
      options: [],
    })
    const itemId = createItemResponse.body.id as string

    const addOptionResponse = await http()
      .post(`/menu/items/${itemId}/options`)
      .set(auth(tenantA, 'employee'))
      .send({ name: 'Ít rau', isActive: true })

    expect(addOptionResponse.status).toBe(201)
    expect(addOptionResponse.body).toMatchObject({
      menuItemId: itemId,
      name: 'Ít rau',
      isActive: true,
      sortOrder: 0,
    })
    const optionId = addOptionResponse.body.id as string

    const updateOptionResponse = await http()
      .patch(`/menu/options/${optionId}`)
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Ít rau sống', sortOrder: 2 })

    expect(updateOptionResponse.status).toBe(200)
    expect(updateOptionResponse.body).toMatchObject({
      name: 'Ít rau sống',
      sortOrder: 2,
      isActive: true,
    })

    const listItemsResponse = await http().get('/menu/items').set(auth(tenantA, 'kitchen'))

    expect(listItemsResponse.status).toBe(200)
    expect(listItemsResponse.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: itemId,
          categoryName: 'Khai vị E2E',
          options: [expect.objectContaining({ id: optionId })],
        }),
      ]),
    )

    const blockedDeleteResponse = await http().delete(`/menu/categories/${categoryId}`).set(auth(tenantA, 'owner'))

    expect(blockedDeleteResponse.status).toBe(409)
    expect(blockedDeleteResponse.body.message).toBe('Error.MenuCategoryNotEmpty')

    const emptyCategoryResponse = await http()
      .post('/menu/categories')
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Danh mục trống' })

    expect(emptyCategoryResponse.status).toBe(201)

    const deleteEmptyResponse = await http()
      .delete(`/menu/categories/${emptyCategoryResponse.body.id as string}`)
      .set(auth(tenantA, 'owner'))

    expect(deleteEmptyResponse.status).toBe(200)

    const deleteOptionResponse = await http().delete(`/menu/options/${optionId}`).set(auth(tenantA, 'owner'))

    expect(deleteOptionResponse.status).toBe(200)
  })

  it('enforces menu status visibility rules for employee, kitchen and owner', async () => {
    const { category, item } = await createCategoryAndItem(tenantA.restaurantId, `status-${randomUUID()}`)

    const kitchenToggleResponse = await http()
      .patch(`/menu/items/${item.id}/status`)
      .set(auth(tenantA, 'kitchen'))
      .send({ status: 'SOLD_OUT' })

    expect(kitchenToggleResponse.status).toBe(200)
    expect(kitchenToggleResponse.body.status).toBe('SOLD_OUT')

    const employeeHideResponse = await http()
      .patch(`/menu/items/${item.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'HIDDEN' })

    expect(employeeHideResponse.status).toBe(403)
    expect(employeeHideResponse.body.message).toBe('Error.MenuItemVisibilityForbidden')

    const ownerHideResponse = await http()
      .patch(`/menu/items/${item.id}/status`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'HIDDEN' })

    expect(ownerHideResponse.status).toBe(200)
    expect(ownerHideResponse.body.status).toBe('HIDDEN')

    const employeeUnhideResponse = await http()
      .patch(`/menu/items/${item.id}/status`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'ACTIVE' })

    expect(employeeUnhideResponse.status).toBe(403)
    expect(employeeUnhideResponse.body.message).toBe('Error.MenuItemVisibilityForbidden')

    const employeeCreateHiddenResponse = await http().post('/menu/items').set(auth(tenantA, 'employee')).send({
      categoryId: category.id,
      name: 'Món ẩn E2E',
      priceVnd: 20_000,
      prepMinutes: 2,
      status: 'HIDDEN',
    })

    expect(employeeCreateHiddenResponse.status).toBe(403)
    expect(employeeCreateHiddenResponse.body.message).toBe('Error.MenuItemVisibilityForbidden')

    const kitchenCreateResponse = await http().post('/menu/items').set(auth(tenantA, 'kitchen')).send({
      categoryId: category.id,
      name: 'Món bếp tạo',
      priceVnd: 20_000,
      prepMinutes: 2,
    })

    expect(kitchenCreateResponse.status).toBe(403)
  })

  it('creates tables with strong QR tokens, enforces owner-only deactivation and duplicate active names', async () => {
    const createResponse = await http()
      .post('/tables')
      .set(auth(tenantA, 'employee'))
      .send({ name: 'Bàn E2E QR', capacity: 6 })

    expect(createResponse.status).toBe(201)
    expect(createResponse.body.name).toBe('Bàn E2E QR')
    expect(createResponse.body.status).toBe('ACTIVE')
    expect(createResponse.body.currentSession).toBeNull()
    expect(Buffer.from(createResponse.body.qrToken as string, 'base64url').length).toBeGreaterThanOrEqual(16)

    const tableId = createResponse.body.id as string
    const qrToken = createResponse.body.qrToken as string

    const previewResponse = await http().get(`/guest/tables/${qrToken}`)

    expect(previewResponse.status).toBe(200)
    expect(previewResponse.body.table).toMatchObject({
      id: tableId,
      name: 'Bàn E2E QR',
      capacity: 6,
    })
    expect(previewResponse.body.openSession).toBeNull()

    const duplicateNameResponse = await http()
      .post('/tables')
      .set(auth(tenantA, 'owner'))
      .send({ name: '  bàn e2e qr  ', capacity: 4 })

    expect(duplicateNameResponse.status).toBe(409)
    expect(duplicateNameResponse.body.message).toBe('Error.TableNameExists')

    const employeeDeactivateResponse = await http()
      .patch(`/tables/${tableId}`)
      .set(auth(tenantA, 'employee'))
      .send({ status: 'INACTIVE' })

    expect(employeeDeactivateResponse.status).toBe(403)
    expect(employeeDeactivateResponse.body.message).toBe('Error.TableStatusForbidden')

    const ownerDeactivateResponse = await http()
      .patch(`/tables/${tableId}`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'INACTIVE' })

    expect(ownerDeactivateResponse.status).toBe(200)
    expect(ownerDeactivateResponse.body.status).toBe('INACTIVE')

    const inactivePreviewResponse = await http().get(`/guest/tables/${qrToken}`)

    expect(inactivePreviewResponse.status).toBe(409)
    expect(inactivePreviewResponse.body.message).toBe('Error.TableInactive')

    const kitchenTablesResponse = await http().get('/tables').set(auth(tenantA, 'kitchen'))
    expect(kitchenTablesResponse.status).toBe(403)

    const invalidPreviewResponse = await http().get('/guest/tables/not-a-valid-token')
    expect(invalidPreviewResponse.status).toBe(404)
    expect(invalidPreviewResponse.body.message).toBe('Error.InvalidQrToken')
  })

  it('opens or joins the correct table session by QR and keeps one open session per table under concurrency', async () => {
    const table = await createTable(tenantA.restaurantId, `Bàn QR ${randomUUID().slice(0, 6)}`)

    const previewResponse = await http().get(`/guest/tables/${table.qrToken}`)
    expect(previewResponse.status).toBe(200)
    expect(previewResponse.body.table.id).toBe(table.id)
    expect(previewResponse.body.openSession).toBeNull()

    const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({
      label: '  Khách đầu tiên  ',
    })

    expect(openResponse.status).toBe(200)
    expect(openResponse.body).toMatchObject({
      session: {
        table: expect.objectContaining({ id: table.id, name: table.name }),
        status: 'OPEN',
        guestDisplayName: table.name,
        openedByType: 'GUEST',
        isLongSession: false,
      },
      tab: {
        number: 1,
        label: 'Khách đầu tiên',
        status: 'OPEN',
        settlementStatus: 'UNCONFIRMED',
        orderingPaused: false,
        unpaidItemCount: 0,
      },
    })

    const sessionId = openResponse.body.session.id as string
    const tabId = openResponse.body.tab.id as string
    const storedSession = await prisma.session.findUnique({ where: { id: sessionId } })

    expect(storedSession?.openedByType).toBe('GUEST')
    expect(storedSession?.openedByMembershipId).toBeNull()
    const storedTab = await prisma.billTab.findUnique({ where: { id: tabId } })
    expect(storedTab?.paymentReference).toMatch(/^SL[0-9A-F]{12}$/)

    const previewWithTabs = await http().get(`/guest/tables/${table.qrToken}`)
    expect(previewWithTabs.status).toBe(200)
    expect(previewWithTabs.body.openSession.tabs).toEqual([
      expect.objectContaining({
        id: tabId,
        number: 1,
        label: 'Khách đầu tiên',
      }),
    ])

    const joinResponse = await http().post(`/guest/tables/${table.qrToken}/tabs/${tabId}/join`)
    expect(joinResponse.status).toBe(200)
    expect(joinResponse.body.session.id).toBe(sessionId)
    expect(joinResponse.body.tab.id).toBe(tabId)
    expect(joinResponse.body.tab.label).toBe('Khách đầu tiên')
    expect(joinResponse.body.guestSessionToken).toEqual(expect.any(String))

    const secondTabResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({
      label: 'Người vào sau',
    })
    expect(secondTabResponse.status).toBe(200)
    expect(secondTabResponse.body.session.id).toBe(sessionId)
    expect(secondTabResponse.body.tab.id).not.toBe(tabId)
    expect(secondTabResponse.body.tab).toMatchObject({
      number: 2,
      label: 'Người vào sau',
      status: 'OPEN',
    })

    const secondTable = await createTable(tenantA.restaurantId, `Bàn QR đua ${randomUUID().slice(0, 6)}`)

    const concurrentResponses = await Promise.all([
      http().post(`/guest/tables/${secondTable.qrToken}/tabs`).send({}),
      http().post(`/guest/tables/${secondTable.qrToken}/tabs`).send({ label: 'Thiết bị khác' }),
    ])

    expect(concurrentResponses.map((response) => response.status)).toEqual([200, 200])
    expect(concurrentResponses[0].body.session.id).toBe(concurrentResponses[1].body.session.id)
    expect(concurrentResponses[0].body.tab.id).not.toBe(concurrentResponses[1].body.tab.id)

    const openSessionCount = await prisma.session.count({
      where: { tableId: secondTable.id, status: 'OPEN' },
    })

    expect(openSessionCount).toBe(1)
    expect(
      await prisma.billTab.count({
        where: { sessionId: concurrentResponses[0].body.session.id as string },
      }),
    ).toBe(2)

    const duplicateStaffOpen = await http()
      .post('/sessions')
      .set(auth(tenantA, 'employee'))
      .send({ tableId: secondTable.id })

    expect(duplicateStaffOpen.status).toBe(409)
    expect(duplicateStaffOpen.body.message).toBe('Error.SessionAlreadyOpen')
  })

  it('lets staff open and rename a session, and blocks deactivating an occupied table', async () => {
    const table = await createTable(tenantA.restaurantId, `Bàn staff ${randomUUID().slice(0, 6)}`)

    const openResponse = await http()
      .post('/sessions')
      .set(auth(tenantA, 'employee'))
      .send({ tableId: table.id, guestDisplayName: '' })

    expect(openResponse.status).toBe(201)
    expect(openResponse.body).toMatchObject({
      table: expect.objectContaining({ id: table.id }),
      status: 'OPEN',
      guestDisplayName: table.name,
      openedByType: 'EMPLOYEE',
      tabs: [
        expect.objectContaining({
          number: 1,
          label: 'Nhóm 1',
          status: 'OPEN',
        }),
      ],
    })

    const storedSession = await prisma.session.findUnique({ where: { id: openResponse.body.id as string } })
    expect(storedSession?.openedByMembershipId).toBe(tenantA.membershipIds.employee)

    const sessionId = openResponse.body.id as string
    const renameResponse = await http()
      .patch(`/sessions/${sessionId}/display-name`)
      .set(auth(tenantA, 'owner'))
      .send({ guestDisplayName: 'Gia đình An' })

    expect(renameResponse.status).toBe(200)
    expect(renameResponse.body.guestDisplayName).toBe('Gia đình An')
    expect(renameResponse.body.tabs).toHaveLength(1)

    const tablesResponse = await http().get('/tables').set(auth(tenantA, 'employee'))
    expect(tablesResponse.status).toBe(200)
    expect(tablesResponse.body.tables).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: table.id,
          currentSession: expect.objectContaining({
            id: sessionId,
            guestDisplayName: 'Gia đình An',
            openTabCount: 1,
          }),
        }),
      ]),
    )

    const createTabResponse = await http()
      .post(`/sessions/${sessionId}/tabs`)
      .set(auth(tenantA, 'employee'))
      .send({ label: '  Nhóm bạn  ' })
    expect(createTabResponse.status).toBe(201)
    expect(createTabResponse.body).toMatchObject({
      sessionId,
      number: 2,
      label: 'Nhóm bạn',
      status: 'OPEN',
    })

    const renameTabResponse = await http()
      .patch(`/tabs/${createTabResponse.body.id as string}`)
      .set(auth(tenantA, 'owner'))
      .send({ label: 'Nhóm đổi tên' })
    expect(renameTabResponse.status).toBe(200)
    expect(renameTabResponse.body).toMatchObject({
      id: createTabResponse.body.id,
      label: 'Nhóm đổi tên',
    })

    const sessionDetail = await http().get(`/sessions/${sessionId}`).set(auth(tenantA, 'employee'))
    expect(sessionDetail.status).toBe(200)
    expect(sessionDetail.body.tabs).toEqual([
      expect.objectContaining({ number: 1, label: 'Nhóm 1' }),
      expect.objectContaining({ number: 2, label: 'Nhóm đổi tên' }),
    ])

    const kitchenCreateTab = await http().post(`/sessions/${sessionId}/tabs`).set(auth(tenantA, 'kitchen')).send({})
    expect(kitchenCreateTab.status).toBe(403)

    const deactivateResponse = await http()
      .patch(`/tables/${table.id}`)
      .set(auth(tenantA, 'owner'))
      .send({ status: 'INACTIVE' })

    expect(deactivateResponse.status).toBe(409)
    expect(deactivateResponse.body.message).toBe('Error.TableHasOpenSession')

    const kitchenOpenResponse = await http().post('/sessions').set(auth(tenantA, 'kitchen')).send({ tableId: table.id })

    expect(kitchenOpenResponse.status).toBe(403)
  })

  it('moves an open session to an active empty table, preserves orders and logs the move, and rejects invalid targets', async () => {
    const sourceTable = await createTable(tenantA.restaurantId, `Bàn chuyển nguồn ${randomUUID().slice(0, 6)}`)
    const targetTable = await createTable(tenantA.restaurantId, `Bàn chuyển đích ${randomUUID().slice(0, 6)}`)
    const occupiedTable = await createTable(tenantA.restaurantId, `Bàn đang kín ${randomUUID().slice(0, 6)}`)
    const inactiveTable = await createTable(tenantA.restaurantId, `Bàn tạm ngưng ${randomUUID().slice(0, 6)}`, {
      status: 'INACTIVE',
    })
    const crossTenantTable = await createTable(tenantB.restaurantId, `Bàn chuyển B ${randomUUID().slice(0, 6)}`)
    const { item } = await createCategoryAndItem(tenantA.restaurantId, `move-${randomUUID()}`)

    const openResponse = await http().post(`/guest/tables/${sourceTable.qrToken}/tabs`).send({})
    expect(openResponse.status).toBe(200)
    const sessionId = openResponse.body.session.id as string
    const tabId = openResponse.body.tab.id as string
    const guestAuth = { Authorization: `Bearer ${openResponse.body.guestSessionToken as string}` }

    const orderResponse = await http()
      .post(`/guest/tabs/${tabId}/orders`)
      .set(guestAuth)
      .send({ idempotencyKey: randomUUID(), items: [{ menuItemId: item.id, quantity: 1 }] })
    expect(orderResponse.status).toBe(201)
    const batchId = orderResponse.body.id as string

    const occupiedOpen = await http().post(`/guest/tables/${occupiedTable.qrToken}/tabs`).send({})
    expect(occupiedOpen.status).toBe(200)

    const kitchenMove = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'kitchen'))
      .send({ tableId: targetTable.id })
    expect(kitchenMove.status).toBe(403)

    const sameTableMove = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'employee'))
      .send({ tableId: sourceTable.id })
    expect(sameTableMove.status).toBe(409)
    expect(sameTableMove.body.message).toBe('Error.SessionAlreadyAtTable')

    const occupiedMove = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'employee'))
      .send({ tableId: occupiedTable.id })
    expect(occupiedMove.status).toBe(409)
    expect(occupiedMove.body.message).toBe('Error.TableOccupied')

    const inactiveMove = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'employee'))
      .send({ tableId: inactiveTable.id })
    expect(inactiveMove.status).toBe(409)
    expect(inactiveMove.body.message).toBe('Error.TableInactive')

    const crossTenantMove = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'employee'))
      .send({ tableId: crossTenantTable.id })
    expect(crossTenantMove.status).toBe(404)
    expect(crossTenantMove.body.message).toBe('Error.TableNotFound')

    const missingSessionMove = await http()
      .patch(`/sessions/${randomUUID()}/table`)
      .set(auth(tenantA, 'owner'))
      .send({ tableId: targetTable.id })
    expect(missingSessionMove.status).toBe(404)
    expect(missingSessionMove.body.message).toBe('Error.SessionNotFound')

    const moveResponse = await http()
      .patch(`/sessions/${sessionId}/table`)
      .set(auth(tenantA, 'employee'))
      .send({ tableId: targetTable.id })
    expect(moveResponse.status).toBe(200)
    expect(moveResponse.body).toMatchObject({
      id: sessionId,
      table: expect.objectContaining({ id: targetTable.id, name: targetTable.name }),
      guestDisplayName: targetTable.name,
      status: 'OPEN',
    })

    const storedSession = await prisma.session.findUnique({ where: { id: sessionId } })
    expect(storedSession).toMatchObject({ tableId: targetTable.id, guestDisplayName: targetTable.name })

    const moveLog = await prisma.sessionTableMove.findFirst({ where: { sessionId } })
    expect(moveLog).toMatchObject({
      fromTableId: sourceTable.id,
      toTableId: targetTable.id,
      movedByMembershipId: tenantA.membershipIds.employee,
    })

    const oldTableResponse = await http().get(`/tables/${sourceTable.id}`).set(auth(tenantA, 'employee'))
    expect(oldTableResponse.body.currentSession).toBeNull()
    const targetTableResponse = await http().get(`/tables/${targetTable.id}`).set(auth(tenantA, 'employee'))
    expect(targetTableResponse.body.currentSession).toMatchObject({
      id: sessionId,
      guestDisplayName: targetTable.name,
    })

    const guestOrdersAfterMove = await http().get(`/guest/tabs/${tabId}/orders`).set(guestAuth)
    expect(guestOrdersAfterMove.status).toBe(200)
    expect(guestOrdersAfterMove.body.tabId).toBe(tabId)
    expect(guestOrdersAfterMove.body.batches).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: batchId })]),
    )

    const targetPreview = await http().get(`/guest/tables/${targetTable.qrToken}`)
    expect(targetPreview.status).toBe(200)
    expect(targetPreview.body.openSession.tabs).toEqual([expect.objectContaining({ id: tabId, label: 'Nhóm 1' })])

    const newQrJoin = await http().post(`/guest/tables/${targetTable.qrToken}/tabs/${tabId}/join`)
    expect(newQrJoin.status).toBe(200)
    expect(newQrJoin.body.session.id).toBe(sessionId)
    expect(newQrJoin.body.tab.id).toBe(tabId)

    const oldQrOpen = await http().post(`/guest/tables/${sourceTable.qrToken}/tabs`).send({})
    expect(oldQrOpen.status).toBe(200)
    expect(oldQrOpen.body.session.id).not.toBe(sessionId)

    const customSource = await createTable(tenantA.restaurantId, `Bàn tên riêng ${randomUUID().slice(0, 6)}`)
    const customTarget = await createTable(tenantA.restaurantId, `Bàn đích tên riêng ${randomUUID().slice(0, 6)}`)
    const customOpen = await http().post(`/guest/tables/${customSource.qrToken}/tabs`).send({ label: 'Khách riêng' })
    expect(customOpen.status).toBe(200)
    const customSessionId = customOpen.body.session.id as string
    const customTabId = customOpen.body.tab.id as string
    const customMove = await http()
      .patch(`/sessions/${customSessionId}/table`)
      .set(auth(tenantA, 'owner'))
      .send({ tableId: customTarget.id })
    expect(customMove.status).toBe(200)
    expect(customMove.body).toMatchObject({
      table: expect.objectContaining({ id: customTarget.id }),
      guestDisplayName: customTarget.name,
      tabs: [
        expect.objectContaining({
          id: customTabId,
          label: 'Khách riêng',
        }),
      ],
    })

    const closedSessionId = customSessionId
    await prisma.session.update({
      where: { id: closedSessionId },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closeReason: 'PAYMENT_CONFIRMED',
      },
    })
    const closedTarget = await createTable(tenantA.restaurantId, `Bàn đích đóng ${randomUUID().slice(0, 6)}`)
    const closedMove = await http()
      .patch(`/sessions/${closedSessionId}/table`)
      .set(auth(tenantA, 'owner'))
      .send({ tableId: closedTarget.id })
    expect(closedMove.status).toBe(409)
    expect(closedMove.body.message).toBe('Error.SessionClosed')

    const raceTarget = await createTable(tenantA.restaurantId, `Bàn đua chuyển ${randomUUID().slice(0, 6)}`)
    const raceResponses = await Promise.all([
      http()
        .patch(`/sessions/${oldQrOpen.body.session.id as string}/table`)
        .set(auth(tenantA, 'employee'))
        .send({ tableId: raceTarget.id }),
      http()
        .patch(`/sessions/${occupiedOpen.body.session.id as string}/table`)
        .set(auth(tenantA, 'employee'))
        .send({ tableId: raceTarget.id }),
    ])
    expect(raceResponses.map((response) => response.status).sort()).toEqual([200, 409])
    expect(
      await prisma.session.count({
        where: { tableId: raceTarget.id, status: 'OPEN' },
      }),
    ).toBe(1)
  })

  it('serves guest menu with categories, active options, SOLD_OUT items and hides HIDDEN items', async () => {
    const table = await createTable(tenantA.restaurantId, `Bàn menu ${randomUUID().slice(0, 6)}`)
    const category = await prisma.menuCategory.create({
      data: { restaurantId: tenantA.restaurantId, name: `Menu E2E ${randomUUID().slice(0, 6)}` },
    })
    await prisma.menuCategory.create({
      data: { restaurantId: tenantA.restaurantId, name: `Empty E2E ${randomUUID().slice(0, 6)}` },
    })

    const activeItem = await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: category.id,
        name: 'Món đang bán E2E',
        priceVnd: 50_000,
        prepMinutes: 8,
        status: 'ACTIVE',
      },
    })
    const soldOutItem = await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: category.id,
        name: 'Món tạm hết E2E',
        priceVnd: 60_000,
        prepMinutes: 10,
        status: 'SOLD_OUT',
      },
    })
    await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: category.id,
        name: 'Món đã ẩn E2E',
        priceVnd: 70_000,
        prepMinutes: 12,
        status: 'HIDDEN',
      },
    })

    const activeOption = await prisma.menuOption.create({
      data: {
        restaurantId: tenantA.restaurantId,
        menuItemId: activeItem.id,
        name: 'Ít cay E2E',
        isActive: true,
        sortOrder: 0,
      },
    })
    await prisma.menuOption.create({
      data: {
        restaurantId: tenantA.restaurantId,
        menuItemId: activeItem.id,
        name: 'Tuỳ chọn đã tắt E2E',
        isActive: false,
        sortOrder: 1,
      },
    })

    const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({})
    expect(openResponse.status).toBe(200)
    const sessionId = openResponse.body.session.id as string
    const tabId = openResponse.body.tab.id as string
    const guestAuth = { Authorization: `Bearer ${openResponse.body.guestSessionToken as string}` }

    const missingGuestCredentialResponse = await http().get(`/guest/tabs/${tabId}/menu`)
    expect(missingGuestCredentialResponse.status).toBe(401)
    expect(missingGuestCredentialResponse.body.message).toBe('Error.MissingGuestSessionToken')

    const menuResponse = await http().get(`/guest/tabs/${tabId}/menu`).set(guestAuth)
    expect(menuResponse.status).toBe(200)

    const returnedCategory = (
      menuResponse.body.categories as Array<{ id: string; name: string; items: Array<Record<string, unknown>> }>
    ).find((item) => item.id === category.id)

    expect(returnedCategory).toBeDefined()
    expect(returnedCategory?.items.map((item) => item.name)).toEqual(
      expect.arrayContaining(['Món đang bán E2E', 'Món tạm hết E2E']),
    )
    expect(returnedCategory?.items.map((item) => item.name)).not.toContain('Món đã ẩn E2E')

    const returnedActive = returnedCategory?.items.find((item) => item.id === activeItem.id)
    const returnedSoldOut = returnedCategory?.items.find((item) => item.id === soldOutItem.id)

    expect(returnedActive).toMatchObject({
      status: 'ACTIVE',
      isOrderable: true,
      options: [
        {
          id: activeOption.id,
          name: 'Ít cay E2E',
          sortOrder: 0,
        },
      ],
    })
    expect(returnedSoldOut).toMatchObject({ status: 'SOLD_OUT', isOrderable: false })

    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closeReason: 'PAYMENT_CONFIRMED',
        closeSource: 'MANUAL',
        closedByMembershipId: tenantA.membershipIds.owner,
      },
    })

    const closedSessionResponse = await http().get(`/guest/tabs/${tabId}`).set(guestAuth)
    expect(closedSessionResponse.status).toBe(409)
    expect(closedSessionResponse.body.message).toBe('Error.SessionClosed')

    const closedMenuResponse = await http().get(`/guest/tabs/${tabId}/menu`).set(guestAuth)
    expect(closedMenuResponse.status).toBe(409)
    expect(closedMenuResponse.body.message).toBe('Error.SessionClosed')
  })

  it('warns when a session exceeds the restaurant threshold', async () => {
    const table = await createTable(tenantA.restaurantId, `Bàn cảnh báo ${randomUUID().slice(0, 6)}`)
    await prisma.restaurantSetting.update({
      where: { restaurantId: tenantA.restaurantId },
      data: { sessionWarningMinutes: 30 },
    })

    try {
      const openResponse = await http().post(`/guest/tables/${table.qrToken}/tabs`).send({})
      expect(openResponse.status).toBe(200)
      const sessionId = openResponse.body.session.id as string
      const tabId = openResponse.body.tab.id as string
      const guestAuth = { Authorization: `Bearer ${openResponse.body.guestSessionToken as string}` }

      await prisma.session.update({
        where: { id: sessionId },
        data: { openedAt: new Date(Date.now() - 40 * 60_000) },
      })

      const detailResponse = await http().get(`/guest/tabs/${tabId}`).set(guestAuth)
      expect(detailResponse.status).toBe(200)
      expect(detailResponse.body).toMatchObject({
        session: {
          restaurant: { sessionWarningMinutes: 30 },
          isLongSession: true,
        },
        tab: {
          id: tabId,
          status: 'OPEN',
        },
      })
      expect(detailResponse.body.session.elapsedMinutes).toBeGreaterThanOrEqual(40)
    } finally {
      await prisma.restaurantSetting.update({
        where: { restaurantId: tenantA.restaurantId },
        data: { sessionWarningMinutes: 90 },
      })
    }
  })

  it('returns 404 for cross-tenant menu, table, option and session resource access', async () => {
    const { category: categoryB, item: itemB } = await createCategoryAndItem(
      tenantB.restaurantId,
      `tenant-b-${randomUUID()}`,
    )
    const optionB = await prisma.menuOption.create({
      data: {
        restaurantId: tenantB.restaurantId,
        menuItemId: itemB.id,
        name: 'Tuỳ chọn B',
        isActive: true,
        sortOrder: 0,
      },
    })
    const tableB = await createTable(tenantB.restaurantId, `Bàn B ${randomUUID().slice(0, 6)}`)
    const openBResponse = await http().post(`/guest/tables/${tableB.qrToken}/tabs`).send({})
    expect(openBResponse.status).toBe(200)
    const sessionBId = openBResponse.body.session.id as string
    const tabBId = openBResponse.body.tab.id as string

    const categoryRead = await http().get('/menu/categories').set(auth(tenantA, 'owner'))
    expect(categoryRead.status).toBe(200)
    expect(categoryRead.body.categories.map((category: { id: string }) => category.id)).not.toContain(categoryB.id)

    const crossCategoryUpdate = await http()
      .patch(`/menu/categories/${categoryB.id}`)
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Hack' })
    expect(crossCategoryUpdate.status).toBe(404)
    expect(crossCategoryUpdate.body.message).toBe('Error.MenuCategoryNotFound')

    const crossCategoryDelete = await http().delete(`/menu/categories/${categoryB.id}`).set(auth(tenantA, 'owner'))
    expect(crossCategoryDelete.status).toBe(404)

    const crossItemRead = await http().get(`/menu/items/${itemB.id}`).set(auth(tenantA, 'owner'))
    expect(crossItemRead.status).toBe(404)
    expect(crossItemRead.body.message).toBe('Error.MenuItemNotFound')

    const { category: categoryA } = await createCategoryAndItem(tenantA.restaurantId, `tenant-a-${randomUUID()}`)

    const crossParentCreate = await http().post('/menu/items').set(auth(tenantA, 'owner')).send({
      categoryId: categoryB.id,
      name: 'Cross parent',
      priceVnd: 10_000,
      prepMinutes: 1,
    })
    expect(crossParentCreate.status).toBe(404)
    expect(crossParentCreate.body.message).toBe('Error.MenuCategoryNotFound')

    const itemA = await prisma.menuItem.create({
      data: {
        restaurantId: tenantA.restaurantId,
        categoryId: categoryA.id,
        name: 'Món A cho cross test',
        priceVnd: 10_000,
        prepMinutes: 1,
      },
    })

    const crossParentUpdate = await http()
      .patch(`/menu/items/${itemA.id}`)
      .set(auth(tenantA, 'owner'))
      .send({ categoryId: categoryB.id })
    expect(crossParentUpdate.status).toBe(404)
    expect(crossParentUpdate.body.message).toBe('Error.MenuCategoryNotFound')

    const crossOptionUpdate = await http()
      .patch(`/menu/options/${optionB.id}`)
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Hack' })
    expect(crossOptionUpdate.status).toBe(404)
    expect(crossOptionUpdate.body.message).toBe('Error.MenuOptionNotFound')

    const crossOptionDelete = await http().delete(`/menu/options/${optionB.id}`).set(auth(tenantA, 'owner'))
    expect(crossOptionDelete.status).toBe(404)

    const crossOptionCreate = await http()
      .post(`/menu/items/${itemB.id}/options`)
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Cross option' })
    expect(crossOptionCreate.status).toBe(404)
    expect(crossOptionCreate.body.message).toBe('Error.MenuItemNotFound')

    const crossTableRead = await http().get(`/tables/${tableB.id}`).set(auth(tenantA, 'owner'))
    expect(crossTableRead.status).toBe(404)
    expect(crossTableRead.body.message).toBe('Error.TableNotFound')

    const crossTableUpdate = await http()
      .patch(`/tables/${tableB.id}`)
      .set(auth(tenantA, 'owner'))
      .send({ name: 'Hack' })
    expect(crossTableUpdate.status).toBe(404)

    const crossSessionOpen = await http().post('/sessions').set(auth(tenantA, 'owner')).send({ tableId: tableB.id })
    expect(crossSessionOpen.status).toBe(404)
    expect(crossSessionOpen.body.message).toBe('Error.TableNotFound')

    const crossSessionRead = await http().get(`/sessions/${sessionBId}`).set(auth(tenantA, 'owner'))
    expect(crossSessionRead.status).toBe(404)
    expect(crossSessionRead.body.message).toBe('Error.SessionNotFound')

    const crossSessionRename = await http()
      .patch(`/sessions/${sessionBId}/display-name`)
      .set(auth(tenantA, 'owner'))
      .send({ guestDisplayName: 'Hack' })
    expect(crossSessionRename.status).toBe(404)

    const crossTabRename = await http().patch(`/tabs/${tabBId}`).set(auth(tenantA, 'owner')).send({ label: 'Hack' })
    expect(crossTabRename.status).toBe(404)
    expect(crossTabRename.body.message).toBe('Error.BillTabNotFound')

    const crossTabCreate = await http().post(`/sessions/${sessionBId}/tabs`).set(auth(tenantA, 'owner')).send({})
    expect(crossTabCreate.status).toBe(404)
    expect(crossTabCreate.body.message).toBe('Error.SessionNotFound')
  })
})
