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
} from './service-requests.error'
import type {
  CreateServiceRequestBodyType,
  GuestServiceRequestsResType,
  ServiceRequestEntityType,
  ServiceRequestStatus,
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
})

@Injectable()
export class ServiceRequestsService {
  constructor(
    private readonly serviceRequestsRepository: ServiceRequestsRepository,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async createGuestRequest(sessionId: string, body: CreateServiceRequestBodyType) {
    try {
      const result = await this.serviceRequestsRepository.createGuestRequest(sessionId, body.type)
      const request = toServiceRequest(result.request)

      if (result.created) {
        this.realtimeGateway.emitServiceRequestCreated({
          restaurantId: result.request.restaurantId,
          payload: {
            sessionId: request.sessionId,
            requestId: request.id,
            type: request.type,
            createdAt: request.createdAt,
          },
        })
      }

      return request
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  async listGuestRequests(sessionId: string): Promise<GuestServiceRequestsResType> {
    await this.findOpenSession(sessionId)
    const requests = await this.serviceRequestsRepository.findGuestRequests(sessionId)

    return {
      sessionId,
      requests: requests.map(toServiceRequest),
    }
  }

  async cancelGuestRequest(sessionId: string, requestId: string) {
    try {
      const result = await this.serviceRequestsRepository.cancelGuestRequest(sessionId, requestId)
      const request = toServiceRequest(result.request)

      this.emitUpdated(
        request.id,
        request.sessionId,
        result.request.restaurantId,
        request.type,
        result.fromStatus,
        request.status,
        request.updatedAt,
      )

      return request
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
      const request = toStaffServiceRequest(result.request)

      this.emitUpdated(
        request.id,
        request.sessionId,
        user.restaurantId,
        request.type,
        result.fromStatus,
        request.status,
        request.updatedAt,
      )

      return request
    } catch (error) {
      this.rethrowDomainError(error)
    }
  }

  private emitUpdated(
    requestId: string,
    sessionId: string,
    restaurantId: string,
    type: ServiceRequestEntityType['type'],
    fromStatus: ServiceRequestStatus,
    toStatus: ServiceRequestStatus,
    updatedAt: string,
  ) {
    this.realtimeGateway.emitServiceRequestUpdated({
      restaurantId,
      payload: {
        sessionId,
        requestId,
        type,
        fromStatus,
        toStatus,
        updatedAt,
      },
    })
  }

  private async findOpenSession(sessionId: string) {
    const session = await this.serviceRequestsRepository.findSessionForRequest(sessionId)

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
      }
    }

    throw error
  }
}
