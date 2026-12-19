import { ConflictException, NotFoundException } from '@nestjs/common'

export const ServiceRequestNotFoundException = new NotFoundException('Error.ServiceRequestNotFound')
export const ServiceRequestStatusConflictException = new ConflictException('Error.ServiceRequestStatusConflict')

export type ServiceRequestDomainErrorCode =
  'SESSION_NOT_FOUND' | 'SESSION_CLOSED' | 'RESTAURANT_SUSPENDED' | 'REQUEST_NOT_FOUND' | 'REQUEST_STATUS_CONFLICT'

export class ServiceRequestDomainError extends Error {
  constructor(public readonly code: ServiceRequestDomainErrorCode) {
    super(code)
  }
}
