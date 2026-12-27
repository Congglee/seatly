import { Injectable } from '@nestjs/common'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { RealtimeGateway } from '../realtime/realtime.gateway'
import {
  SessionClosedException,
  SessionNotFoundException,
  SessionRestaurantSuspendedException,
} from '../sessions/sessions.error'
import {
  ServiceRequestDomainError,
  ServiceRequestNotFoundException,
  ServiceRequestStatusConflictException,
  ServiceRequestTabClosedException,
  ServiceRequestTabNotFoundException,
} from './service-requests.error'
import type {
  CreateServiceRequestBodyType,
  GuestTabServiceRequestsResType,
  ServiceRequestEntityType,
  StaffServiceRequestType,
  StaffServiceRequestsResType,
  StaffUpdateServiceRequestStatusBodyType,
} from './service-requests.model'
import {
  ServiceRequestsRepository,
  type ServiceRequestRecord,
  type StaffServiceRequestRecord,
} from './service-requests.repo'

const toServiceRequest = (record: ServiceRequestRecord | StaffServiceRequestRecord): ServiceRequestEntityType => ({
  id: record.id,
  sessionId: record.sessionId,
  tabId: record.tabId,
  type: record.type,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  acknowledgedAt: record.acknowledgedAt?.toISOString() ?? null,
  acknowledgedByName: record.acknowledgedByMembership?.user.displayName ?? null,
  closedAt: record.closedAt?.toISOString() ?? null,
  closedByName: record.closedByMembership?.user.displayName ?? null,
  updatedAt: record.updatedAt.toISOString(),
})

const toStaffServiceRequest = (record: StaffServiceRequestRecord): StaffServiceRequestType => ({
  ...toServiceRequest(record),
  session: {
    id: record.session.id,
    tableId: record.session.tableId,
    tableName: record.session.table.name,
    guestDisplayName: record.session.guestDisplayName,
    openedAt: record.session.openedAt.toISOString(),
    status: record.session.status,
  },
  tab: record.tab
    ? {
        id: record.tab.id,
        number: record.tab.number,
        label: record.tab.label,
        status: record.tab.status,
      }
    : null,
})

@Injectable()
export class ServiceRequestsService {
  constructor(
    private readonly serviceRequestsRepository: ServiceRequestsRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async createGuestRequest(tabId: string, body: CreateServiceRequestBodyType) {
    try {
      const result = await this.serviceRequestsRepository.createGuestRequest(tabId, body.type)
      const request = result.request

      if (result.created) {
        this.realtimeGateway.emitServiceRequestCreated({
          restaurantId: request.restaurantId,
          payload: {
            sessionId: request.sessionId,
            tabId: request.tabId,
            requestId: request.id,
            type: request.type,
            createdAt: request.createdAt.toISOString(),
          },
        })
      }

      return toServiceRequest(request)
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listGuestRequests(tabId: string): Promise<GuestTabServiceRequestsResType> {
    const tab = await this.findOpenGuestTab(tabId)
    const requests = await this.serviceRequestsRepository.findGuestRequests({
      sessionId: tab.sessionId,
      tabId: tab.id,
    })

    return {
      sessionId: tab.sessionId,
      tabId: tab.id,
      requests: requests.map(toServiceRequest),
    }
  }

  async cancelGuestRequest(tabId: string, requestId: string) {
    try {
      const result = await this.serviceRequestsRepository.cancelGuestRequest(tabId, requestId)
      const request = result.request
      const occurredAt = request.updatedAt.toISOString()

      this.realtimeGateway.emitServiceRequestUpdated({
        restaurantId: request.restaurantId,
        payload: {
          sessionId: request.sessionId,
          tabId: request.tabId,
          requestId: request.id,
          type: request.type,
          fromStatus: result.fromStatus,
          toStatus: request.status,
          updatedAt: occurredAt,
        },
      })

      return toServiceRequest(request)
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listStaffRequests(restaurantId: string): Promise<StaffServiceRequestsResType> {
    const requests = await this.serviceRequestsRepository.findStaffRequests(restaurantId)

    return {
      requests: requests.map(toStaffServiceRequest),
    }
  }

  async updateStaffRequestStatus(
    user: AccessTokenPayload,
    requestId: string,
    body: StaffUpdateServiceRequestStatusBodyType,
  ) {
    try {
      const result = await this.serviceRequestsRepository.updateStaffRequestStatus({
        restaurantId: user.restaurantId,
        requestId,
        membershipId: user.membershipId,
        status: body.status,
      })
      const request = result.request

      this.realtimeGateway.emitServiceRequestUpdated({
        restaurantId: user.restaurantId,
        payload: {
          sessionId: request.sessionId,
          tabId: request.tabId,
          requestId: request.id,
          type: request.type,
          fromStatus: result.fromStatus,
          toStatus: request.status,
          updatedAt: request.updatedAt.toISOString(),
        },
      })

      return toStaffServiceRequest(request)
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  private async findOpenGuestTab(tabId: string) {
    const tab = await this.serviceRequestsRepository.findTabForRequest(tabId)

    if (!tab) {
      throw ServiceRequestTabNotFoundException
    }

    if (tab.session.restaurant.status !== 'ACTIVE') {
      throw SessionRestaurantSuspendedException
    }

    if (tab.session.status !== 'OPEN') {
      throw SessionClosedException
    }

    if (tab.status !== 'OPEN') {
      throw ServiceRequestTabClosedException
    }

    return tab
  }

  private rethrowDomainError(error: unknown): never {
    if (error instanceof ServiceRequestDomainError) {
      switch (error.code) {
        case 'SESSION_NOT_FOUND':
          throw SessionNotFoundException
        case 'SESSION_CLOSED':
          throw SessionClosedException
        case 'RESTAURANT_SUSPENDED':
          throw SessionRestaurantSuspendedException
        case 'REQUEST_NOT_FOUND':
          throw ServiceRequestNotFoundException
        case 'REQUEST_STATUS_CONFLICT':
          throw ServiceRequestStatusConflictException
        case 'TAB_NOT_FOUND':
          throw ServiceRequestTabNotFoundException
        case 'TAB_CLOSED':
          throw ServiceRequestTabClosedException
      }
    }

    throw error
  }
}
