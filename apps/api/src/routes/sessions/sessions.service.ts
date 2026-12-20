import { ForbiddenException, Injectable } from '@nestjs/common'
import { MenuService } from '../menu/menu.service'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import { StaffRole } from '../../shared/constants/role.constant'
import { TokenService } from '../../shared/services/token.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  GuestQrInvalidException,
  SessionAlreadyAtTableException,
  SessionAlreadyOpenException,
  SessionClosedException,
  SessionDomainError,
  SessionNotFoundException,
  SessionRestaurantSuspendedException,
  SessionTableNotFoundException,
  TableInactiveException,
  TableOccupiedException,
} from './sessions.error'
import type {
  GuestOpenSessionBodyType,
  MoveSessionTableBodyType,
  SessionOpenedByType,
  StaffOpenSessionBodyType,
  UpdateSessionDisplayNameBodyType,
} from './sessions.model'
import { SessionsRepository } from './sessions.repo'

type SessionRecord = NonNullable<Awaited<ReturnType<SessionsRepository['findSessionById']>>>

const DEFAULT_SESSION_WARNING_MINUTES = 90

const normalizeDisplayName = (value: string | null | undefined) => {
  if (value === null || value === undefined) {
    return null
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

@Injectable()
export class SessionsService {
  constructor(
    private readonly sessionsRepository: SessionsRepository,
    private readonly menuService: MenuService,
    private readonly tokenService: TokenService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async getGuestTablePreview(qrToken: string) {
    const table = await this.sessionsRepository.findTableByQrToken(qrToken)

    if (!table) {
      throw GuestQrInvalidException
    }

    if (table.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (table.status !== 'ACTIVE') {
      throw TableInactiveException
    }

    const openSession = table.sessions[0] ?? null

    return {
      table: {
        id: table.id,
        name: table.name,
        capacity: table.capacity,
      },
      openSession: openSession
        ? {
            id: openSession.id,
            guestDisplayName: openSession.guestDisplayName,
            openedAt: openSession.openedAt.toISOString(),
          }
        : null,
    }
  }

  async openOrJoinGuestSession(body: GuestOpenSessionBodyType) {
    let result: { sessionId: string }

    try {
      result = await this.sessionsRepository.openOrJoinGuestSession({
        qrToken: body.qrToken.trim(),
        guestDisplayName: normalizeDisplayName(body.guestDisplayName),
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    const session = await this.getGuestSessionDetail(result.sessionId)
    const credential = this.tokenService.signGuestSessionToken({
      role: 'GUEST',
      sessionId: session.id,
      restaurantId: session.restaurant.id,
    })

    return {
      ...session,
      guestSessionToken: credential.token,
      guestSessionTokenExpiresAt: credential.expiresAt,
    }
  }

  async getGuestSessionDetail(sessionId: string) {
    const session = await this.findOpenGuestSession(sessionId)
    const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(session.id)
    return this.toSessionDetail(session, unpaidItemCount)
  }

  async getGuestPaymentResult(sessionId: string) {
    const session = await this.sessionsRepository.findSessionPaymentResult(sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    if (session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (session.status === 'OPEN') {
      return {
        sessionId: session.id,
        status: 'OPEN' as const,
        tableName: session.table.name,
        guestDisplayName: session.guestDisplayName,
        closedAt: null,
        payment: null,
      }
    }

    const hasPaymentEvidence = session.closeReason === 'PAYMENT_CONFIRMED' && session.payment !== null

    return {
      sessionId: session.id,
      status: hasPaymentEvidence ? ('PAID' as const) : ('CLOSED' as const),
      tableName: session.table.name,
      guestDisplayName: session.guestDisplayName,
      closedAt: session.closedAt?.toISOString() ?? null,
      payment:
        hasPaymentEvidence && session.payment
          ? {
              method: session.payment.method,
              amountDueVnd: session.payment.amountDueVnd,
              amountReceivedVnd: session.payment.amountReceivedVnd,
              reconciliation: session.payment.reconciliation,
              confirmedAt: session.payment.confirmedAt.toISOString(),
            }
          : null,
    }
  }

  async getGuestMenu(sessionId: string) {
    const session = await this.findOpenGuestSession(sessionId)
    return this.menuService.getGuestMenu(session.restaurantId)
  }

  async getGuestRealtimeToken(sessionId: string) {
    const session = await this.findOpenGuestSession(sessionId)
    return this.tokenService.signRealtimeToken({
      role: 'GUEST',
      restaurantId: session.restaurantId,
      sessionId: session.id,
    })
  }

  async openStaffSession(user: AccessTokenPayload, body: StaffOpenSessionBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    let result: { sessionId: string }

    try {
      result = await this.sessionsRepository.openStaffSession({
        restaurantId: user.restaurantId,
        tableId: body.tableId,
        guestDisplayName: normalizeDisplayName(body.guestDisplayName),
        openedByType: user.role,
        openedByMembershipId: user.membershipId,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    return this.getStaffSessionDetail(user.restaurantId, result.sessionId)
  }

  async getStaffSessionDetail(restaurantId: string, sessionId: string) {
    const session = await this.sessionsRepository.findSessionById(restaurantId, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(session.id)
    return this.toSessionDetail(session, unpaidItemCount)
  }

  async updateStaffSessionDisplayName(restaurantId: string, sessionId: string, body: UpdateSessionDisplayNameBodyType) {
    const session = await this.sessionsRepository.findSessionById(restaurantId, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    if (session.status !== 'OPEN') {
      throw SessionClosedException
    }

    const updated = await this.sessionsRepository.updateSessionDisplayName(
      restaurantId,
      sessionId,
      body.guestDisplayName.trim(),
    )

    if (!updated) {
      throw SessionNotFoundException
    }

    const refreshed = await this.sessionsRepository.findSessionById(restaurantId, sessionId)

    if (!refreshed) {
      throw SessionNotFoundException
    }

    const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(refreshed.id)
    return this.toSessionDetail(refreshed, unpaidItemCount)
  }

  async moveStaffSessionTable(user: AccessTokenPayload, sessionId: string, body: MoveSessionTableBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    let result: {
      sessionId: string
      fromTableId: string
      fromTableName: string
      toTableId: string
      toTableName: string
      movedAt: Date
    }

    try {
      result = await this.sessionsRepository.moveStaffSessionTable({
        restaurantId: user.restaurantId,
        sessionId,
        toTableId: body.tableId,
        movedByMembershipId: user.membershipId,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    const session = await this.getStaffSessionDetail(user.restaurantId, result.sessionId)
    this.realtimeGateway.emitSessionTableMoved({
      restaurantId: user.restaurantId,
      payload: {
        sessionId: result.sessionId,
        fromTableId: result.fromTableId,
        fromTableName: result.fromTableName,
        toTableId: result.toTableId,
        toTableName: result.toTableName,
        movedAt: result.movedAt.toISOString(),
      },
    })

    return session
  }

  private async findOpenGuestSession(sessionId: string) {
    const session = await this.sessionsRepository.findSessionById(null, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    if (session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (session.status !== 'OPEN') {
      throw SessionClosedException
    }

    return session
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof SessionDomainError) {
      switch (error.code) {
        case 'INVALID_QR':
          throw GuestQrInvalidException
        case 'TABLE_INACTIVE':
          throw TableInactiveException
        case 'RESTAURANT_SUSPENDED':
          throw SessionRestaurantSuspendedException
        case 'TABLE_NOT_FOUND':
          throw SessionTableNotFoundException
        case 'TABLE_OCCUPIED':
          throw TableOccupiedException
        case 'SESSION_ALREADY_OPEN':
          throw SessionAlreadyOpenException
        case 'SESSION_NOT_FOUND':
          throw SessionNotFoundException
        case 'SESSION_CLOSED':
          throw SessionClosedException
        case 'SAME_TABLE':
          throw SessionAlreadyAtTableException
      }
    }

    throw error
  }

  private async toSessionDetail(record: SessionRecord, unpaidItemCount: number) {
    const warningMinutes = record.restaurant.settings?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - record.openedAt.getTime()) / 60_000))
    const openedByType: SessionOpenedByType =
      record.openedByType === 'OWNER' || record.openedByType === 'EMPLOYEE' ? record.openedByType : 'GUEST'
    const settlement = await this.sessionsRepository.getSettlementState(record.id)

    return {
      id: record.id,
      restaurant: {
        id: record.restaurant.id,
        name: record.restaurant.name,
        sessionWarningMinutes: warningMinutes,
      },
      table: {
        id: record.table.id,
        name: record.table.name,
        capacity: record.table.capacity,
      },
      status: record.status,
      guestDisplayName: record.guestDisplayName,
      openedAt: record.openedAt.toISOString(),
      openedByType,
      elapsedMinutes,
      isLongSession: elapsedMinutes >= warningMinutes,
      sessionWarningMinutes: warningMinutes,
      unpaidItemCount,
      settlementStatus: settlement.settlementStatus,
      orderingPaused: settlement.orderingPaused,
    }
  }
}
