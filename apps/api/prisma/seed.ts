import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { PrismaNeon } from '@prisma/adapter-neon'
import { hash as hashPassword } from 'bcryptjs'
import { PrismaClient } from '../src/generated/prisma/client'

const envPath = path.resolve('.env')

if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath)
}

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is required to run seed')
}

const adapter = new PrismaNeon({ connectionString })
const prisma = new PrismaClient({ adapter })

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function seedId(key: string): string {
  const value = hash(key)
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-4${value.slice(13, 16)}-8${value.slice(17, 20)}-${value.slice(20, 32)}`
}

function paymentReference(key: string): string {
  return `SL${hash(`payment-reference:${key}`).slice(0, 12).toUpperCase()}`
}

function optionSetKey(optionIds: string[]): string {
  return hash([...optionIds].sort().join(','))
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000)
}

type RoleKey = 'owner' | 'employee' | 'kitchen'

interface TenantSeed {
  key: 'a' | 'b' | 'c'
  name: string
  address: string
  phone: string
  tableCount: number
  paymentEnabled: boolean
}

const tenants: TenantSeed[] = [
  {
    key: 'a',
    name: 'Quán A - Quota',
    address: '1 Đường Seed, Quận 1',
    phone: '0900000001',
    tableCount: 30,
    paymentEnabled: false,
  },
  {
    key: 'b',
    name: 'Quán B - Sample',
    address: '2 Đường Seed, Quận 1',
    phone: '0900000002',
    tableCount: 10,
    paymentEnabled: true,
  },
  {
    key: 'c',
    name: 'Quán C - Tenant',
    address: '3 Đường Seed, Quận 1',
    phone: '0900000003',
    tableCount: 30,
    paymentEnabled: false,
  },
]

const staffRoles: Array<{ key: RoleKey; role: 'OWNER' | 'EMPLOYEE' | 'KITCHEN'; label: string }> = [
  { key: 'owner', role: 'OWNER', label: 'Owner' },
  { key: 'employee', role: 'EMPLOYEE', label: 'Employee' },
  { key: 'kitchen', role: 'KITCHEN', label: 'Kitchen' },
]

const categories = [
  { slug: 'khai-vi', name: 'Khai vị' },
  { slug: 'mon-chinh', name: 'Món chính' },
  { slug: 'do-uong', name: 'Đồ uống' },
]

// Dish images are hosted on UploadThing. Pexels photos use the Pexels License.
// Cơm sườn photo: "Cơm Tấm, Da Nang, Vietnam" by Christopher Crouzet, CC BY-SA 4.0,
// https://commons.wikimedia.org/wiki/File:C%C6%A1m_T%E1%BA%A5m,_Da_Nang,_Vietnam.jpg
const items = [
  {
    slug: 'goi-cuon',
    category: 'khai-vi',
    name: 'Gỏi cuốn',
    priceVnd: 45000,
    prepMinutes: 5,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsPmUBCTvolGA5FeuOtKwkgDYXriczNn3B6d78',
  },
  {
    slug: 'cha-gio',
    category: 'khai-vi',
    name: 'Chả giò',
    priceVnd: 55000,
    prepMinutes: 7,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsvw1k5EWNXCmuVwW9yhSLR6oap8J5bzDTcsx7',
  },
  {
    slug: 'banh-xeo',
    category: 'khai-vi',
    name: 'Bánh xèo',
    priceVnd: 65000,
    prepMinutes: 10,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZstaTWuDOc0ciSuWpT3qGH2mPhv8OxUaLyDgNQ',
  },
  {
    slug: 'com-ga',
    category: 'mon-chinh',
    name: 'Cơm gà',
    priceVnd: 65000,
    prepMinutes: 12,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsPbg8QkTvolGA5FeuOtKwkgDYXriczNn3B6d7',
  },
  {
    slug: 'pho-bo',
    category: 'mon-chinh',
    name: 'Phở bò',
    priceVnd: 70000,
    prepMinutes: 10,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsGo1vTOYbY5NFOIZlAdUVX08vPDoatsH9iWkE',
  },
  {
    slug: 'bun-cha',
    category: 'mon-chinh',
    name: 'Bún chả',
    priceVnd: 65000,
    prepMinutes: 10,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsI8XhANENmnQblp4gwoPiyVCF3TaMfZ7URJjr',
  },
  {
    slug: 'com-suon',
    category: 'mon-chinh',
    name: 'Cơm sườn',
    priceVnd: 70000,
    prepMinutes: 12,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsBygCycG8MKeA1op37QPxkOCXJN62vZfTRycY',
  },
  {
    slug: 'tra-da',
    category: 'do-uong',
    name: 'Trà đá',
    priceVnd: 5000,
    prepMinutes: 1,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZsdco2jvziGvyeY8DNjznKAZmaH4gUdJpPf2u5',
  },
  {
    slug: 'tra-chanh',
    category: 'do-uong',
    name: 'Trà chanh',
    priceVnd: 15000,
    prepMinutes: 3,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZs8nClYCuemI9xSiL6MW5ruftlNwgTOA4h0GDU',
  },
  {
    slug: 'nuoc-ngot',
    category: 'do-uong',
    name: 'Nước ngọt',
    priceVnd: 20000,
    prepMinutes: 1,
    imageUrl: 'https://zhv4nbx2mv.ufs.sh/f/9UXd51tHtJZshzpEKqVsUopT0wCi9uzb4gMl2JDKZYAyxfmW',
  },
] as const

const optionsByItem: Record<string, string[]> = {
  'goi-cuon': ['Ít rau', 'Không tương'],
  'pho-bo': ['Ít hành', 'Không hành', 'Thêm bánh'],
  'com-ga': ['Ít cơm', 'Không hành'],
  'tra-chanh': ['Ít đường', 'Không đá'],
}

type ItemSlug = (typeof items)[number]['slug']

const itemBySlug = new Map(items.map((item) => [item.slug, item]))

async function main(): Promise<void> {
  const seedPassword = process.env.SEED_STAFF_PASSWORD

  if (!seedPassword || seedPassword.length < 6) {
    throw new Error('SEED_STAFF_PASSWORD with at least 6 characters is required to run seed')
  }

  const seedPasswordHash = await hashPassword(seedPassword, 10)
  const now = new Date()
  const historyOpenedAt = addMinutes(now, -120)
  const historyBatchAt = addMinutes(historyOpenedAt, 5)
  const historyClosedAt = addMinutes(now, -60)
  const openNow = addMinutes(now, -20)
  const openBatchAt = addMinutes(openNow, 5)
  const resetSample = process.argv.includes('--reset')
  const seededRestaurantIds = tenants.map((tenant) => seedId(`restaurant:${tenant.key}`))
  const seededUserIds = tenants.flatMap((tenant) =>
    staffRoles.map((staffRole) => seedId(`user:${tenant.key}:${staffRole.key}`)),
  )

  const summary = await prisma.$transaction(
    async (tx) => {
      if (resetSample) {
        const seededMemberships = await tx.membership.findMany({
          where: { restaurantId: { in: seededRestaurantIds } },
          select: { userId: true },
        })
        const resetUserIds = [
          ...new Set([...seededUserIds, ...seededMemberships.map((membership) => membership.userId)]),
        ]

        await tx.auditLog.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.cashierShift.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.payment.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.sepayTransaction.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.paymentQr.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.serviceRequest.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.orderItemStatusHistory.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.orderItemOption.deleteMany({
          where: { orderItem: { restaurantId: { in: seededRestaurantIds } } },
        })
        await tx.orderItemTabMove.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.orderItem.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.orderBatch.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.billTab.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.sessionTableMove.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.session.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.menuOption.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.menuItem.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.menuCategory.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.diningTable.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.refreshToken.updateMany({
          where: { userId: { in: resetUserIds }, replacedByTokenId: { not: null } },
          data: { replacedByTokenId: null },
        })
        await tx.refreshToken.deleteMany({ where: { userId: { in: resetUserIds } } })
        await tx.membership.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.user.deleteMany({ where: { id: { in: resetUserIds } } })
        await tx.restaurantPaymentAccount.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.restaurantLimit.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.restaurantSetting.deleteMany({ where: { restaurantId: { in: seededRestaurantIds } } })
        await tx.restaurant.deleteMany({ where: { id: { in: seededRestaurantIds } } })
      }

      let tableCount = 0
      let menuItemCount = 0
      let optionCount = 0
      let orderItemCount = 0

      for (const tenant of tenants) {
        const restaurantId = seedId(`restaurant:${tenant.key}`)

        await tx.restaurant.upsert({
          where: { id: restaurantId },
          update: {
            name: tenant.name,
            address: tenant.address,
            phone: tenant.phone,
            status: 'ACTIVE',
          },
          create: {
            id: restaurantId,
            name: tenant.name,
            address: tenant.address,
            phone: tenant.phone,
            status: 'ACTIVE',
          },
        })

        await tx.restaurantSetting.upsert({
          where: { restaurantId },
          update: {},
          create: { restaurantId },
        })

        await tx.restaurantLimit.upsert({
          where: { restaurantId },
          update: {},
          create: { restaurantId },
        })

        await tx.restaurantPaymentAccount.upsert({
          where: { restaurantId },
          update: {
            bankBin: '970436',
            accountNumber: '0123456789',
            accountHolderName: 'SEATLY SAMPLE',
            isEnabled: tenant.paymentEnabled,
          },
          create: {
            restaurantId,
            bankBin: '970436',
            accountNumber: '0123456789',
            accountHolderName: 'SEATLY SAMPLE',
            isEnabled: tenant.paymentEnabled,
          },
        })

        const staff: Record<RoleKey, { userId: string; membershipId: string }> = {
          owner: { userId: seedId(`user:${tenant.key}:owner`), membershipId: seedId(`membership:${tenant.key}:owner`) },
          employee: {
            userId: seedId(`user:${tenant.key}:employee`),
            membershipId: seedId(`membership:${tenant.key}:employee`),
          },
          kitchen: {
            userId: seedId(`user:${tenant.key}:kitchen`),
            membershipId: seedId(`membership:${tenant.key}:kitchen`),
          },
        }

        for (const staffRole of staffRoles) {
          const ids = staff[staffRole.key]
          const email = `${staffRole.key}.${tenant.key}@seatly.local`
          const displayName = `${staffRole.label} ${tenant.name}`

          await tx.user.upsert({
            where: { id: ids.userId },
            update: { email, displayName, passwordHash: seedPasswordHash },
            create: { id: ids.userId, email, displayName, passwordHash: seedPasswordHash },
          })

          await tx.membership.upsert({
            where: { id: ids.membershipId },
            update: { userId: ids.userId, restaurantId, role: staffRole.role, status: 'ACTIVE' },
            create: {
              id: ids.membershipId,
              userId: ids.userId,
              restaurantId,
              role: staffRole.role,
              status: 'ACTIVE',
            },
          })
        }

        for (let index = 1; index <= tenant.tableCount; index++) {
          const tableId = seedId(`table:${tenant.key}:${index}`)
          const tableData = {
            restaurantId,
            name: `Bàn ${index}`,
            capacity: index % 4 === 0 ? 2 : 4,
            qrToken: hash(`qr:${tenant.key}:${index}`),
            status: 'ACTIVE' as const,
          }

          await tx.diningTable.upsert({
            where: { id: tableId },
            update: tableData,
            create: { id: tableId, ...tableData },
          })
          tableCount++
        }

        for (const category of categories) {
          const categoryId = seedId(`category:${tenant.key}:${category.slug}`)
          await tx.menuCategory.upsert({
            where: { id: categoryId },
            update: { restaurantId, name: category.name },
            create: { id: categoryId, restaurantId, name: category.name },
          })
        }

        for (const item of items) {
          const itemId = seedId(`item:${tenant.key}:${item.slug}`)
          const categoryId = seedId(`category:${tenant.key}:${item.category}`)

          await tx.menuItem.upsert({
            where: { id: itemId },
            update: {
              restaurantId,
              categoryId,
              name: item.name,
              imageUrl: item.imageUrl,
              priceVnd: item.priceVnd,
              prepMinutes: item.prepMinutes,
              status: 'ACTIVE',
            },
            create: {
              id: itemId,
              restaurantId,
              categoryId,
              name: item.name,
              imageUrl: item.imageUrl,
              priceVnd: item.priceVnd,
              prepMinutes: item.prepMinutes,
              status: 'ACTIVE',
            },
          })
          menuItemCount++

          const optionNames = optionsByItem[item.slug] ?? []

          for (const [optionIndex, optionName] of optionNames.entries()) {
            const optionId = seedId(`option:${tenant.key}:${item.slug}:${optionIndex}`)
            const optionData = {
              restaurantId,
              menuItemId: itemId,
              name: optionName,
              isActive: true,
              sortOrder: optionIndex,
            }

            await tx.menuOption.upsert({
              where: { id: optionId },
              update: optionData,
              create: { id: optionId, ...optionData },
            })
            optionCount++
          }
        }

        const employeeMembershipId = staff.employee.membershipId
        const kitchenMembershipId = staff.kitchen.membershipId

        const historySessionId = seedId(`session:${tenant.key}:history`)
        const historyTabId = seedId(`tab:${tenant.key}:history`)
        const historyTableId = seedId(`table:${tenant.key}:1`)
        const historyBatchId = seedId(`batch:${tenant.key}:history`)
        const historyBatchKey = seedId(`idempotency:${tenant.key}:history`)

        await tx.session.upsert({
          where: { id: historySessionId },
          update: {
            restaurantId,
            tableId: historyTableId,
            status: 'CLOSED',
            guestDisplayName: 'Bàn 1',
            openedAt: historyOpenedAt,
            openedByType: 'GUEST',
            openedByMembershipId: null,
            closedAt: historyClosedAt,
            closeReason: 'PAYMENT_CONFIRMED',
            closeSource: 'MANUAL',
            closedByMembershipId: employeeMembershipId,
            closeNote: null,
          },
          create: {
            id: historySessionId,
            restaurantId,
            tableId: historyTableId,
            status: 'CLOSED',
            guestDisplayName: 'Bàn 1',
            openedAt: historyOpenedAt,
            openedByType: 'GUEST',
            openedByMembershipId: null,
            closedAt: historyClosedAt,
            closeReason: 'PAYMENT_CONFIRMED',
            closeSource: 'MANUAL',
            closedByMembershipId: employeeMembershipId,
            closeNote: null,
          },
        })

        const historyTabData = {
          restaurantId,
          sessionId: historySessionId,
          number: 1,
          label: 'Nhóm 1',
          paymentReference: paymentReference(`session:${tenant.key}:history`),
          status: 'CLOSED' as const,
          openedByType: 'GUEST',
          openedByMembershipId: null,
          openedAt: historyOpenedAt,
          closedAt: historyClosedAt,
          closeReason: 'PAYMENT_CONFIRMED' as const,
          closeSource: 'MANUAL' as const,
          closedByMembershipId: employeeMembershipId,
          closeNote: null,
        }

        await tx.billTab.upsert({
          where: { id: historyTabId },
          update: historyTabData,
          create: { id: historyTabId, ...historyTabData },
        })

        await tx.orderBatch.upsert({
          where: { id: historyBatchId },
          update: {
            restaurantId,
            sessionId: historySessionId,
            idempotencyKey: historyBatchKey,
            createdByMembershipId: null,
            createdAt: historyBatchAt,
          },
          create: {
            id: historyBatchId,
            restaurantId,
            sessionId: historySessionId,
            idempotencyKey: historyBatchKey,
            createdByMembershipId: null,
            createdAt: historyBatchAt,
          },
        })

        const historyItems: Array<{
          slug: ItemSlug
          quantity: number
          optionIndexes: number[]
          status: 'SERVED'
        }> = [
          {
            slug: 'pho-bo',
            quantity: 1,
            optionIndexes: [0, 1],
            status: 'SERVED',
          },
          {
            slug: 'tra-chanh',
            quantity: 2,
            optionIndexes: [0],
            status: 'SERVED',
          },
        ]

        let historyDueTotal = 0

        for (const [lineIndex, line] of historyItems.entries()) {
          const menuItem = itemBySlug.get(line.slug)

          if (!menuItem) {
            throw new Error(`Missing seed menu item ${line.slug}`)
          }

          const itemId = seedId(`order-item:${tenant.key}:history:${lineIndex}`)
          const optionIds = line.optionIndexes.map((optionIndex) =>
            seedId(`option:${tenant.key}:${line.slug}:${optionIndex}`),
          )
          const dueAt = addMinutes(historyBatchAt, menuItem.prepMinutes + 5)

          await tx.orderItem.upsert({
            where: { id: itemId },
            update: {
              restaurantId,
              sessionId: historySessionId,
              tabId: historyTabId,
              batchId: historyBatchId,
              menuItemId: seedId(`item:${tenant.key}:${line.slug}`),
              nameSnapshot: menuItem.name,
              unitPriceVnd: menuItem.priceVnd,
              quantity: line.quantity,
              note: null,
              optionSetKey: optionSetKey(optionIds),
              status: line.status,
              prepMinutes: menuItem.prepMinutes,
              dueAt,
              isRushed: false,
              createdAt: historyBatchAt,
            },
            create: {
              id: itemId,
              restaurantId,
              sessionId: historySessionId,
              tabId: historyTabId,
              batchId: historyBatchId,
              menuItemId: seedId(`item:${tenant.key}:${line.slug}`),
              nameSnapshot: menuItem.name,
              unitPriceVnd: menuItem.priceVnd,
              quantity: line.quantity,
              note: null,
              optionSetKey: optionSetKey(optionIds),
              status: line.status,
              prepMinutes: menuItem.prepMinutes,
              dueAt,
              isRushed: false,
              createdAt: historyBatchAt,
            },
          })
          orderItemCount++
          historyDueTotal += menuItem.priceVnd * line.quantity

          for (const [optionIndex, optionId] of optionIds.entries()) {
            const optionName = optionsByItem[line.slug]?.[optionIndex] ?? ''
            const orderOptionId = seedId(`order-option:${tenant.key}:history:${lineIndex}:${optionIndex}`)
            await tx.orderItemOption.upsert({
              where: { id: orderOptionId },
              update: {
                orderItemId: itemId,
                optionId,
                optionNameSnapshot: optionName,
                sortOrder: optionIndex,
              },
              create: {
                id: orderOptionId,
                orderItemId: itemId,
                optionId,
                optionNameSnapshot: optionName,
                sortOrder: optionIndex,
              },
            })
          }

          const transitions: Array<{
            from: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | null
            to: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED'
            actorType: 'GUEST' | 'KITCHEN' | 'EMPLOYEE'
            actorMembershipId: string | null
            minutesAfterBatch: number
          }> = [
            { from: null, to: 'PENDING', actorType: 'GUEST', actorMembershipId: null, minutesAfterBatch: 0 },
            {
              from: 'PENDING',
              to: 'ACCEPTED',
              actorType: 'KITCHEN',
              actorMembershipId: kitchenMembershipId,
              minutesAfterBatch: 1,
            },
            {
              from: 'ACCEPTED',
              to: 'PREPARING',
              actorType: 'KITCHEN',
              actorMembershipId: kitchenMembershipId,
              minutesAfterBatch: 2,
            },
            {
              from: 'PREPARING',
              to: 'READY',
              actorType: 'KITCHEN',
              actorMembershipId: kitchenMembershipId,
              minutesAfterBatch: 7,
            },
            {
              from: 'READY',
              to: 'SERVED',
              actorType: 'EMPLOYEE',
              actorMembershipId: employeeMembershipId,
              minutesAfterBatch: 10,
            },
          ]

          for (const [transitionIndex, transition] of transitions.entries()) {
            const historyId = seedId(`status-history:${tenant.key}:history:${lineIndex}:${transitionIndex}`)
            await tx.orderItemStatusHistory.upsert({
              where: { id: historyId },
              update: {
                restaurantId,
                orderItemId: itemId,
                fromStatus: transition.from,
                toStatus: transition.to,
                actorType: transition.actorType,
                actorMembershipId: transition.actorMembershipId,
                occurredAt: addMinutes(historyBatchAt, transition.minutesAfterBatch),
                note: null,
              },
              create: {
                id: historyId,
                restaurantId,
                orderItemId: itemId,
                fromStatus: transition.from,
                toStatus: transition.to,
                actorType: transition.actorType,
                actorMembershipId: transition.actorMembershipId,
                occurredAt: addMinutes(historyBatchAt, transition.minutesAfterBatch),
                note: null,
              },
            })
          }
        }

        await tx.payment.upsert({
          where: { id: seedId(`payment:${tenant.key}:history`) },
          update: {
            restaurantId,
            sessionId: historySessionId,
            tabId: historyTabId,
            method: 'CASH',
            amountDueVnd: historyDueTotal,
            amountReceivedVnd: historyDueTotal,
            reconciliation: 'EXACT',
            reconciliationNote: null,
            confirmedAt: historyClosedAt,
            confirmedByMembershipId: employeeMembershipId,
          },
          create: {
            id: seedId(`payment:${tenant.key}:history`),
            restaurantId,
            sessionId: historySessionId,
            tabId: historyTabId,
            method: 'CASH',
            amountDueVnd: historyDueTotal,
            amountReceivedVnd: historyDueTotal,
            reconciliation: 'EXACT',
            reconciliationNote: null,
            confirmedAt: historyClosedAt,
            confirmedByMembershipId: employeeMembershipId,
          },
        })

        if (tenant.key === 'b') {
          const openSessionId = seedId('session:b:open')
          const openTabId = seedId('tab:b:open')
          const openTableId = seedId('table:b:2')
          const openBatchId = seedId('batch:b:open')
          const openBatchKey = seedId('idempotency:b:open')

          await tx.session.upsert({
            where: { id: openSessionId },
            update: {
              restaurantId,
              tableId: openTableId,
              status: 'OPEN',
              guestDisplayName: 'Bàn 2',
              openedAt: openNow,
              openedByType: 'GUEST',
              openedByMembershipId: null,
              closedAt: null,
              closeReason: null,
              closeSource: null,
              closedByMembershipId: null,
              closeNote: null,
            },
            create: {
              id: openSessionId,
              restaurantId,
              tableId: openTableId,
              status: 'OPEN',
              guestDisplayName: 'Bàn 2',
              openedAt: openNow,
              openedByType: 'GUEST',
              openedByMembershipId: null,
            },
          })

          const openTabData = {
            restaurantId,
            sessionId: openSessionId,
            number: 1,
            label: 'Nhóm 1',
            paymentReference: paymentReference('session:b:open'),
            status: 'OPEN' as const,
            openedByType: 'GUEST',
            openedByMembershipId: null,
            openedAt: openNow,
            closedAt: null,
            closeReason: null,
            closeSource: null,
            closedByMembershipId: null,
            closeNote: null,
          }

          await tx.billTab.upsert({
            where: { id: openTabId },
            update: openTabData,
            create: { id: openTabId, ...openTabData },
          })

          await tx.orderBatch.upsert({
            where: { id: openBatchId },
            update: {
              restaurantId,
              sessionId: openSessionId,
              idempotencyKey: openBatchKey,
              createdByMembershipId: null,
              createdAt: openBatchAt,
            },
            create: {
              id: openBatchId,
              restaurantId,
              sessionId: openSessionId,
              idempotencyKey: openBatchKey,
              createdByMembershipId: null,
              createdAt: openBatchAt,
            },
          })

          const openLine = items.find((item) => item.slug === 'com-ga')
          if (!openLine) throw new Error('Missing open sample item')

          const openItemId = seedId('order-item:b:open:0')
          const openOptionIds = [seedId('option:b:com-ga:0')]
          const openDueAt = addMinutes(openBatchAt, openLine.prepMinutes + 5)

          await tx.orderItem.upsert({
            where: { id: openItemId },
            update: {
              restaurantId,
              sessionId: openSessionId,
              tabId: openTabId,
              batchId: openBatchId,
              menuItemId: seedId('item:b:com-ga'),
              nameSnapshot: openLine.name,
              unitPriceVnd: openLine.priceVnd,
              quantity: 1,
              note: null,
              optionSetKey: optionSetKey(openOptionIds),
              status: 'ACCEPTED',
              prepMinutes: openLine.prepMinutes,
              dueAt: openDueAt,
              isRushed: false,
              createdAt: openBatchAt,
            },
            create: {
              id: openItemId,
              restaurantId,
              sessionId: openSessionId,
              tabId: openTabId,
              batchId: openBatchId,
              menuItemId: seedId('item:b:com-ga'),
              nameSnapshot: openLine.name,
              unitPriceVnd: openLine.priceVnd,
              quantity: 1,
              note: null,
              optionSetKey: optionSetKey(openOptionIds),
              status: 'ACCEPTED',
              prepMinutes: openLine.prepMinutes,
              dueAt: openDueAt,
              isRushed: false,
              createdAt: openBatchAt,
            },
          })
          orderItemCount++

          await tx.orderItemOption.upsert({
            where: { id: seedId('order-option:b:open:0:0') },
            update: {
              orderItemId: openItemId,
              optionId: openOptionIds[0],
              optionNameSnapshot: 'Ít cơm',
              sortOrder: 0,
            },
            create: {
              id: seedId('order-option:b:open:0:0'),
              orderItemId: openItemId,
              optionId: openOptionIds[0],
              optionNameSnapshot: 'Ít cơm',
              sortOrder: 0,
            },
          })

          await tx.orderItemStatusHistory.upsert({
            where: { id: seedId('status-history:b:open:0:0') },
            update: {
              restaurantId,
              orderItemId: openItemId,
              fromStatus: null,
              toStatus: 'PENDING',
              actorType: 'GUEST',
              actorMembershipId: null,
              occurredAt: openBatchAt,
              note: null,
            },
            create: {
              id: seedId('status-history:b:open:0:0'),
              restaurantId,
              orderItemId: openItemId,
              fromStatus: null,
              toStatus: 'PENDING',
              actorType: 'GUEST',
              actorMembershipId: null,
              occurredAt: openBatchAt,
              note: null,
            },
          })

          await tx.orderItemStatusHistory.upsert({
            where: { id: seedId('status-history:b:open:0:1') },
            update: {
              restaurantId,
              orderItemId: openItemId,
              fromStatus: 'PENDING',
              toStatus: 'ACCEPTED',
              actorType: 'KITCHEN',
              actorMembershipId: kitchenMembershipId,
              occurredAt: addMinutes(openBatchAt, 1),
              note: null,
            },
            create: {
              id: seedId('status-history:b:open:0:1'),
              restaurantId,
              orderItemId: openItemId,
              fromStatus: 'PENDING',
              toStatus: 'ACCEPTED',
              actorType: 'KITCHEN',
              actorMembershipId: kitchenMembershipId,
              occurredAt: addMinutes(openBatchAt, 1),
              note: null,
            },
          })
        }
      }

      return { restaurantCount: tenants.length, tableCount, menuItemCount, optionCount, orderItemCount }
    },
    { maxWait: 10_000, timeout: 120_000 },
  )

  console.log(
    `${resetSample ? 'Reset and seed' : 'Seed'} complete: ${summary.restaurantCount} restaurants, ${summary.tableCount} tables, ${summary.menuItemCount} menu items, ${summary.optionCount} options, ${summary.orderItemCount} order items`,
  )
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
