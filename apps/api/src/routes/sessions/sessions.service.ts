import { ForbiddenException, Injectable } from '@nestjs/common'
import { MenuService } from '../menu/menu.service'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import { StaffRole } from '../../shared/constants/role.constant'
import { TokenService } from '../../shared/services/token.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import {
  BillTabClosedException,
  BillTabNotFoundException,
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
  CreateBillTabBodyType,
  MoveSessionTableBodyType,
  RenameBillTabBodyType,
  SessionOpenedByType,
  StaffOpenSessionBodyType,
  UpdateSessionDisplayNameBodyType,
} from './sessions.model'
import { SessionsRepository, type BillTabDetailRecord, type BillTabRecord, type SessionRecord } from './sessions.repo'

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
            tabs: openSession.billTabs.map((tab) => ({
              id: tab.id,
              number: tab.number,
              label: tab.label,
              openedAt: tab.openedAt.toISOString(),
            })),
          }
        : null,
    }
  }

  async createGuestTab(qrToken: string, body: CreateBillTabBodyType) {
    let result: { sessionId: string; tabId: string }

    try {
      result = await this.sessionsRepository.createGuestTab({
        qrToken: qrToken.trim(),
        label: normalizeDisplayName(body.label),
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    return this.buildGuestTabEntry(result.tabId)
  }

  async joinGuestTab(qrToken: string, tabId: string) {
    let result: { sessionId: string; tabId: string }

    try {
      result = await this.sessionsRepository.joinGuestTab({
        qrToken: qrToken.trim(),
        tabId,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    return this.buildGuestTabEntry(result.tabId)
  }

  async getGuestTabDetail(tabId: string) {
    const tab = await this.findOpenGuestTab(tabId)
    const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(tab.id)
    const settlement = await this.sessionsRepository.getSettlementState(tab.id)

    return this.toGuestTabDetail(tab, unpaidItemCount, settlement)
  }

  async getGuestPaymentResult(tabId: string) {
    const tab = await this.sessionsRepository.findTabPaymentResult(tabId)

    if (!tab) {
      throw BillTabNotFoundException
    }

    if (tab.session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (tab.status === 'OPEN' && tab.session.status === 'OPEN') {
      return {
        tabId: tab.id,
        sessionId: tab.sessionId,
        tabLabel: tab.label,
        tableName: tab.session.table.name,
        status: 'OPEN' as const,
        closedAt: null,
        payment: null,
      }
    }

    const hasPaymentEvidence = tab.closeReason === 'PAYMENT_CONFIRMED' && tab.payment !== null

    return {
      tabId: tab.id,
      sessionId: tab.sessionId,
      tabLabel: tab.label,
      tableName: tab.session.table.name,
      status: hasPaymentEvidence ? ('PAID' as const) : ('CLOSED' as const),
      closedAt: tab.closedAt?.toISOString() ?? null,
      payment:
        hasPaymentEvidence && tab.payment
          ? {
              method: tab.payment.method,
              amountDueVnd: tab.payment.amountDueVnd,
              amountReceivedVnd: tab.payment.amountReceivedVnd,
              reconciliation: tab.payment.reconciliation,
              confirmedAt: tab.payment.confirmedAt.toISOString(),
            }
          : null,
    }
  }

  async getGuestMenu(tabId: string) {
    const tab = await this.findOpenGuestTab(tabId)
    return this.menuService.getGuestMenu(tab.restaurantId)
  }

  async getGuestRealtimeToken(tabId: string) {
    const tab = await this.findOpenGuestTab(tabId)
    return this.tokenService.signRealtimeToken({
      role: 'GUEST',
      restaurantId: tab.restaurantId,
      sessionId: tab.sessionId,
      tabId: tab.id,
    })
  }

  async openStaffSession(user: AccessTokenPayload, body: StaffOpenSessionBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    let result: { sessionId: string }

    try {
      result = await this.sessionsRepository.createStaffSession({
        restaurantId: user.restaurantId,
        tableId: body.tableId,
        guestDisplayName: normalizeDisplayName(body.guestDisplayName),
        openedByType: user.role,
        openedByMembershipId: user.membershipId,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    const session = await this.getStaffSessionDetail(user.restaurantId, result.sessionId)
    const firstTab = session.tabs[0]

    if (firstTab) {
      this.realtimeGateway.emitBillTabCreated({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: session.id,
          tabId: firstTab.id,
          number: firstTab.number,
          label: firstTab.label,
          openedAt: firstTab.openedAt,
        },
      })
    }

    return session
  }

  async getStaffSessionDetail(restaurantId: string, sessionId: string) {
    const session = await this.sessionsRepository.findSessionById(restaurantId, sessionId)

    if (!session) {
      throw SessionNotFoundException
    }

    return this.toStaffSessionDetail(session)
  }

  async createStaffTab(user: AccessTokenPayload, sessionId: string, body: CreateBillTabBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    let result: { sessionId: string; tabId: string }

    try {
      result = await this.sessionsRepository.createStaffTab({
        restaurantId: user.restaurantId,
        sessionId,
        label: normalizeDisplayName(body.label),
        openedByType: user.role,
        openedByMembershipId: user.membershipId,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    const summary = await this.getStaffTabSummary(user.restaurantId, result.tabId)
    this.realtimeGateway.emitBillTabCreated({
      restaurantId: user.restaurantId,
      payload: {
        sessionId: summary.sessionId,
        tabId: summary.id,
        number: summary.number,
        label: summary.label,
        openedAt: summary.openedAt,
      },
    })

    return summary
  }

  async renameStaffTab(user: AccessTokenPayload, tabId: string, body: RenameBillTabBodyType) {
    if (user.role !== StaffRole.OWNER && user.role !== StaffRole.EMPLOYEE) {
      throw new ForbiddenException('Error.Forbidden')
    }

    try {
      await this.sessionsRepository.renameStaffTab({
        restaurantId: user.restaurantId,
        tabId,
        label: body.label,
      })
    } catch (error) {
      this.rethrowDomainError(error)
    }

    const summary = await this.getStaffTabSummary(user.restaurantId, tabId)
    this.realtimeGateway.emitBillTabUpdated({
      restaurantId: user.restaurantId,
      payload: {
        sessionId: summary.sessionId,
        tabId: summary.id,
        label: summary.label,
        updatedAt: new Date().toISOString(),
      },
    })

    return summary
  }

  async getStaffTabSummary(restaurantId: string, tabId: string) {
    const tab = await this.sessionsRepository.findTabDetail(restaurantId, tabId)

    if (!tab) {
      throw BillTabNotFoundException
    }

    const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(tab.id)
    const settlement = await this.sessionsRepository.getSettlementState(tab.id)
    return this.toBillTabSummary(tab, unpaidItemCount, settlement)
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

    return this.getStaffSessionDetail(restaurantId, sessionId)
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

  private async buildGuestTabEntry(tabId: string) {
    const detail = await this.getGuestTabDetail(tabId)
    const credential = this.tokenService.signGuestSessionToken({
      role: 'GUEST',
      sessionId: detail.session.id,
      tabId: detail.tab.id,
      restaurantId: detail.session.restaurant.id,
    })

    return {
      ...detail,
      guestSessionToken: credential.token,
      guestSessionTokenExpiresAt: credential.expiresAt,
    }
  }

  private async findOpenGuestTab(tabId: string): Promise<BillTabDetailRecord> {
    const tab = await this.sessionsRepository.findTabDetail(null, tabId)

    if (!tab) {
      throw BillTabNotFoundException
    }

    if (tab.session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (tab.session.status !== 'OPEN') {
      throw SessionClosedException
    }

    if (tab.status !== 'OPEN') {
      throw BillTabClosedException
    }

    return tab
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
        case 'TAB_NOT_FOUND':
          throw BillTabNotFoundException
        case 'TAB_CLOSED':
          throw BillTabClosedException
      }
    }

    throw error
  }

  private getSessionBase(record: SessionRecord) {
    const warningMinutes = record.restaurant.settings?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - record.openedAt.getTime()) / 60_000))
    const openedByType: SessionOpenedByType =
      record.openedByType === 'OWNER' || record.openedByType === 'EMPLOYEE' ? record.openedByType : 'GUEST'

    return {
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
    }
  }

  private async toStaffSessionDetail(record: SessionRecord) {
    const tabs = await Promise.all(
      record.billTabs.map(async (tab) => {
        const unpaidItemCount = await this.sessionsRepository.countUnpaidItems(tab.id)
        const settlement = await this.sessionsRepository.getSettlementState(tab.id)
        return this.toBillTabSummary(tab, unpaidItemCount, settlement)
      }),
    )

    return {
      id: record.id,
      ...this.getSessionBase(record),
      tabs,
    }
  }

  private toGuestTabDetail(
    tab: BillTabDetailRecord,
    unpaidItemCount: number,
    settlement: { settlementStatus: 'UNCONFIRMED' | 'WAITING_SERVICE' | 'REVIEW' | 'PAID'; orderingPaused: boolean },
  ) {
    const warningMinutes = tab.session.restaurant.settings?.sessionWarningMinutes ?? DEFAULT_SESSION_WARNING_MINUTES
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - tab.session.openedAt.getTime()) / 60_000))
    const openedByType: SessionOpenedByType =
      tab.session.openedByType === 'OWNER' || tab.session.openedByType === 'EMPLOYEE'
        ? tab.session.openedByType
        : 'GUEST'

    return {
      session: {
        id: tab.session.id,
        restaurant: {
          id: tab.session.restaurant.id,
          name: tab.session.restaurant.name,
          sessionWarningMinutes: warningMinutes,
        },
        table: {
          id: tab.session.table.id,
          name: tab.session.table.name,
          capacity: tab.session.table.capacity,
        },
        status: tab.session.status,
        guestDisplayName: tab.session.guestDisplayName,
        openedAt: tab.session.openedAt.toISOString(),
        openedByType,
        elapsedMinutes,
        isLongSession: elapsedMinutes >= warningMinutes,
      },
      tab: this.toBillTabSummary(tab, unpaidItemCount, settlement),
    }
  }

  private toBillTabSummary(
    tab: BillTabRecord | BillTabDetailRecord,
    unpaidItemCount: number,
    settlement: { settlementStatus: 'UNCONFIRMED' | 'WAITING_SERVICE' | 'REVIEW' | 'PAID'; orderingPaused: boolean },
  ) {
    return {
      id: tab.id,
      sessionId: tab.sessionId,
      number: tab.number,
      label: tab.label,
      status: tab.status,
      openedAt: tab.openedAt.toISOString(),
      closedAt: tab.closedAt?.toISOString() ?? null,
      closeReason: tab.closeReason,
      closeSource: tab.closeSource,
      settlementStatus: settlement.settlementStatus,
      orderingPaused: settlement.orderingPaused,
      unpaidItemCount,
    }
  }
}
