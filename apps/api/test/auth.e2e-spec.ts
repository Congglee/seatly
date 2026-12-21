import { Controller, Get, INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { createHash, randomUUID } from 'node:crypto'
import request from 'supertest'
import { App } from 'supertest/types'
import { AppModule } from '../src/app.module'
import { StaffRole } from '../src/shared/constants/role.constant'
import { ActiveUser } from '../src/shared/decorators/active-user.decorator'
import { Roles } from '../src/shared/decorators/roles.decorator'
import { HashingService } from '../src/shared/services/hashing.service'
import { PrismaService } from '../src/shared/services/prisma.service'
import type { AccessTokenPayload } from '../src/shared/types/jwt.type'

jest.setTimeout(30_000)

const OWNER_EMAIL = 'owner.b@seatly.local'
const EMPLOYEE_EMAIL = 'employee.b@seatly.local'
const KITCHEN_EMAIL = 'kitchen.b@seatly.local'

const seedPassword = process.env.SEED_STAFF_PASSWORD

if (!seedPassword) {
  throw new Error('SEED_STAFF_PASSWORD is required to run auth e2e tests')
}

@Controller('test-roles')
class RoleProbeController {
  @Get('owner')
  @Roles(StaffRole.OWNER)
  ownerOnly(@ActiveUser() user: AccessTokenPayload) {
    return { role: user.role, restaurantId: user.restaurantId }
  }
}

interface Fixture {
  email: string
  membershipId: string
  restaurantId: string
  userId: string
}

interface FixtureOptions {
  membershipStatus: 'ACTIVE' | 'INACTIVE'
  restaurantStatus: 'ACTIVE' | 'SUSPENDED'
}

describe('Auth, role and tenant HTTP (e2e)', () => {
  let app: INestApplication<App>
  let prisma: PrismaService
  let hashingService: HashingService
  const trackedRefreshTokenHashes = new Set<string>()
  const fixtureUserIds: string[] = []
  const fixtureRestaurantIds: string[] = []
  let statusFixture: Fixture
  let activeFixture: Fixture

  const http = () => request(app.getHttpServer())

  const recordRefreshToken = (body: { refreshToken?: unknown }) => {
    if (typeof body.refreshToken === 'string') {
      trackedRefreshTokenHashes.add(createHash('sha256').update(body.refreshToken).digest('hex'))
    }
  }

  const login = async (email: string, password: string = seedPassword) => {
    const response = await http().post('/auth/login').send({ email, password })

    recordRefreshToken(response.body)
    return response
  }

  const createFixture = async (options: FixtureOptions): Promise<Fixture> => {
    const fixtureId = randomUUID()
    const userId = randomUUID()
    const membershipId = randomUUID()
    const restaurantId = randomUUID()
    const email = `auth-e2e-${fixtureId}@seatly.local`
    const passwordHash = await hashingService.hash(seedPassword)

    await prisma.restaurant.create({
      data: {
        id: restaurantId,
        name: `Auth E2E ${fixtureId.slice(0, 8)}`,
        status: options.restaurantStatus,
      },
    })

    await prisma.user.create({
      data: {
        id: userId,
        email,
        displayName: 'Auth E2E Fixture',
        passwordHash,
      },
    })

    await prisma.membership.create({
      data: {
        id: membershipId,
        userId,
        restaurantId,
        role: 'OWNER',
        status: options.membershipStatus,
      },
    })

    fixtureUserIds.push(userId)
    fixtureRestaurantIds.push(restaurantId)

    return {
      email,
      membershipId,
      restaurantId,
      userId,
    }
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RoleProbeController],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    prisma = app.get(PrismaService)
    hashingService = app.get(HashingService)

    statusFixture = await createFixture({ membershipStatus: 'INACTIVE', restaurantStatus: 'ACTIVE' })
    activeFixture = await createFixture({ membershipStatus: 'ACTIVE', restaurantStatus: 'ACTIVE' })
  })

  afterAll(async () => {
    if (prisma) {
      const tokenHashes = [...trackedRefreshTokenHashes]

      if (tokenHashes.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { tokenHash: { in: tokenHashes } } })
      }

      if (fixtureUserIds.length > 0) {
        await prisma.refreshToken.deleteMany({ where: { userId: { in: fixtureUserIds } } })
        await prisma.membership.deleteMany({ where: { userId: { in: fixtureUserIds } } })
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

  it('rejects invalid credentials with 401 Error.InvalidCredentials', async () => {
    const wrongPassword = await http()
      .post('/auth/login')
      .send({ email: OWNER_EMAIL, password: `${seedPassword}-wrong` })
    const unknownEmail = await http()
      .post('/auth/login')
      .send({ email: `unknown-${randomUUID()}@seatly.local`, password: seedPassword })

    expect(wrongPassword.status).toBe(401)
    expect(wrongPassword.body.message).toBe('Error.InvalidCredentials')
    expect(unknownEmail.status).toBe(401)
    expect(unknownEmail.body.message).toBe('Error.InvalidCredentials')
  })

  it('logs in active staff and returns tenant profile from membership, ignoring client restaurantId', async () => {
    const loginResponse = await login(OWNER_EMAIL)
    expect(loginResponse.status).toBe(200)
    expect(typeof loginResponse.body.accessToken).toBe('string')
    expect(typeof loginResponse.body.refreshToken).toBe('string')
    expect(Date.parse(loginResponse.body.accessTokenExpiresAt)).not.toBeNaN()
    expect(Date.parse(loginResponse.body.refreshTokenExpiresAt)).not.toBeNaN()

    const expectedUser = await prisma.user.findUnique({
      where: { email: OWNER_EMAIL },
      include: { membership: { include: { restaurant: true } } },
    })

    if (!expectedUser?.membership) {
      throw new Error('Seeded owner account is missing membership')
    }

    const meResponse = await http()
      .get('/auth/me')
      .query({ restaurantId: statusFixture.restaurantId })
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .set('x-restaurant-id', statusFixture.restaurantId)

    expect(meResponse.status).toBe(200)
    expect(meResponse.body).toMatchObject({
      id: expectedUser.id,
      email: expectedUser.email,
      displayName: expectedUser.displayName,
      membershipId: expectedUser.membership.id,
      restaurantId: expectedUser.membership.restaurant.id,
      restaurantName: expectedUser.membership.restaurant.name,
      role: 'OWNER',
    })
    expect(meResponse.body.restaurantId).not.toBe(statusFixture.restaurantId)
  })

  it('blocks inactive memberships and suspended restaurants at login, refresh and /auth/me', async () => {
    const inactiveLogin = await login(statusFixture.email)
    expect(inactiveLogin.status).toBe(403)
    expect(inactiveLogin.body.message).toBe('Error.InactiveMembership')

    await prisma.membership.update({
      where: { id: statusFixture.membershipId },
      data: { status: 'ACTIVE' },
    })
    await prisma.restaurant.update({
      where: { id: statusFixture.restaurantId },
      data: { status: 'SUSPENDED' },
    })

    const suspendedLogin = await login(statusFixture.email)
    expect(suspendedLogin.status).toBe(403)
    expect(suspendedLogin.body.message).toBe('Error.RestaurantSuspended')

    await prisma.restaurant.update({
      where: { id: statusFixture.restaurantId },
      data: { status: 'ACTIVE' },
    })

    const activeLogin = await login(statusFixture.email)
    expect(activeLogin.status).toBe(200)

    await prisma.membership.update({
      where: { id: statusFixture.membershipId },
      data: { status: 'INACTIVE' },
    })

    const refreshResponse = await http()
      .post('/auth/refresh-token')
      .send({ refreshToken: activeLogin.body.refreshToken })
    expect(refreshResponse.status).toBe(403)
    expect(refreshResponse.body.message).toBe('Error.InactiveMembership')

    const meResponse = await http().get('/auth/me').set('Authorization', `Bearer ${activeLogin.body.accessToken}`)
    expect(meResponse.status).toBe(403)
    expect(meResponse.body.message).toBe('Error.InactiveMembership')
  })

  it('rotates refresh tokens, rejects rotated-token reuse with 409 and invalid tokens with 401', async () => {
    const loginResponse = await login(activeFixture.email)
    expect(loginResponse.status).toBe(200)

    const firstRefresh = await http()
      .post('/auth/refresh-token')
      .send({ refreshToken: loginResponse.body.refreshToken })
    expect(firstRefresh.status).toBe(200)
    expect(typeof firstRefresh.body.refreshToken).toBe('string')
    expect(firstRefresh.body.refreshToken).not.toBe(loginResponse.body.refreshToken)
    recordRefreshToken(firstRefresh.body)

    const replayResponse = await http()
      .post('/auth/refresh-token')
      .send({ refreshToken: loginResponse.body.refreshToken })
    expect(replayResponse.status).toBe(409)
    expect(replayResponse.body.message).toBe('Error.RefreshTokenConflict')

    const invalidResponse = await http().post('/auth/refresh-token').send({ refreshToken: 'not-a-valid-refresh-token' })
    expect(invalidResponse.status).toBe(401)
    expect(invalidResponse.body.message).toBe('Error.InvalidRefreshToken')

    const secondRefresh = await http()
      .post('/auth/refresh-token')
      .send({ refreshToken: firstRefresh.body.refreshToken })
    expect(secondRefresh.status).toBe(200)
    recordRefreshToken(secondRefresh.body)
  })

  it('allows only one winner for concurrent refresh requests', async () => {
    const loginResponse = await login(activeFixture.email)
    expect(loginResponse.status).toBe(200)

    const responses = await Promise.all([
      http().post('/auth/refresh-token').send({ refreshToken: loginResponse.body.refreshToken }),
      http().post('/auth/refresh-token').send({ refreshToken: loginResponse.body.refreshToken }),
    ])
    const sortedStatuses = responses.map((response) => response.status).sort((a, b) => a - b)
    const winner = responses.find((response) => response.status === 200)
    const conflict = responses.find((response) => response.status === 409)

    expect(sortedStatuses).toEqual([200, 409])
    expect(winner).toBeDefined()
    expect(conflict?.body.message).toBe('Error.RefreshTokenConflict')

    if (winner) {
      recordRefreshToken(winner.body)
      const meResponse = await http().get('/auth/me').set('Authorization', `Bearer ${winner.body.accessToken}`)
      expect(meResponse.status).toBe(200)
    }
  })

  it('logs out, requires access auth, and revokes the refresh token', async () => {
    const loginResponse = await login(activeFixture.email)
    expect(loginResponse.status).toBe(200)

    const unauthorizedLogout = await http().post('/auth/logout').send({ refreshToken: loginResponse.body.refreshToken })
    expect(unauthorizedLogout.status).toBe(401)
    expect(unauthorizedLogout.body.message).toBe('Error.MissingAccessToken')

    const logoutResponse = await http()
      .post('/auth/logout')
      .set('Authorization', `Bearer ${loginResponse.body.accessToken}`)
      .send({ refreshToken: loginResponse.body.refreshToken })
    expect(logoutResponse.status).toBe(200)
    expect(logoutResponse.body.message).toBe('Logged out successfully')

    const refreshAfterLogout = await http()
      .post('/auth/refresh-token')
      .send({ refreshToken: loginResponse.body.refreshToken })
    expect(refreshAfterLogout.status).toBe(401)
    expect(refreshAfterLogout.body.message).toBe('Error.InvalidRefreshToken')
  })

  it('enforces roles over HTTP with the global AuthenticationGuard and RolesGuard', async () => {
    const ownerLogin = await login(OWNER_EMAIL)
    const employeeLogin = await login(EMPLOYEE_EMAIL)
    const kitchenLogin = await login(KITCHEN_EMAIL)
    expect(ownerLogin.status).toBe(200)
    expect(employeeLogin.status).toBe(200)
    expect(kitchenLogin.status).toBe(200)

    const anonymousResponse = await http().get('/test-roles/owner')
    expect(anonymousResponse.status).toBe(401)

    const employeeResponse = await http()
      .get('/test-roles/owner')
      .set('Authorization', `Bearer ${employeeLogin.body.accessToken}`)
    expect(employeeResponse.status).toBe(403)
    expect(employeeResponse.body.message).toBe('Error.Forbidden')

    const kitchenResponse = await http()
      .get('/test-roles/owner')
      .set('Authorization', `Bearer ${kitchenLogin.body.accessToken}`)
    expect(kitchenResponse.status).toBe(403)
    expect(kitchenResponse.body.message).toBe('Error.Forbidden')

    const ownerResponse = await http()
      .get('/test-roles/owner')
      .set('Authorization', `Bearer ${ownerLogin.body.accessToken}`)
    expect(ownerResponse.status).toBe(200)
    expect(ownerResponse.body.role).toBe('OWNER')
    expect(typeof ownerResponse.body.restaurantId).toBe('string')
  })

  it('updates own profile and avatar with role and URL validation', async () => {
    const ownerLogin = await login(activeFixture.email)
    expect(ownerLogin.status).toBe(200)

    const ownerAuth = { Authorization: `Bearer ${ownerLogin.body.accessToken as string}` }
    const avatarUrl = 'https://demo.ufs.sh/f/avatar-test.png'
    const updatedProfile = await http().patch('/auth/me').set(ownerAuth).send({
      displayName: 'Auth E2E Updated',
      avatarUrl,
    })
    expect(updatedProfile.status).toBe(200)
    expect(updatedProfile.body).toMatchObject({
      id: activeFixture.userId,
      displayName: 'Auth E2E Updated',
      avatarUrl,
    })

    const meAfterUpdate = await http().get('/auth/me').set(ownerAuth)
    expect(meAfterUpdate.status).toBe(200)
    expect(meAfterUpdate.body.displayName).toBe('Auth E2E Updated')
    expect(meAfterUpdate.body.avatarUrl).toBe(avatarUrl)

    const clearedProfile = await http().patch('/auth/me').set(ownerAuth).send({ avatarUrl: '' })
    expect(clearedProfile.status).toBe(200)
    expect(clearedProfile.body.avatarUrl).toBeNull()

    const invalidAvatar = await http()
      .patch('/auth/me')
      .set(ownerAuth)
      .send({ avatarUrl: 'https://example.com/avatar.png' })
    expect(invalidAvatar.status).toBe(422)

    const kitchenLogin = await login(KITCHEN_EMAIL)
    expect(kitchenLogin.status).toBe(200)
    const kitchenProfileUpdate = await http()
      .patch('/auth/me')
      .set({ Authorization: `Bearer ${kitchenLogin.body.accessToken as string}` })
      .send({ displayName: 'Kitchen Updated' })
    expect(kitchenProfileUpdate.status).toBe(403)
  })

  it('limits login attempts to five per minute per email and IP', async () => {
    const email = `rate-limit-${randomUUID()}@seatly.local`

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await http().post('/auth/login').send({ email, password: 'wrong-password' })
      expect(response.status).toBe(401)
      expect(response.body.message).toBe('Error.InvalidCredentials')
    }

    const limitedResponse = await http().post('/auth/login').send({ email, password: 'wrong-password' })
    expect(limitedResponse.status).toBe(429)
    expect(limitedResponse.body.message).toBe('Error.TooManyLoginAttempts')
  })
})
