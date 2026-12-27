import { ConflictException, NotFoundException } from '@nestjs/common'

export const ServiceRequestNotFoundException = new NotFoundException('Error.ServiceRequestNotFound')
export const ServiceRequestStatusConflictException = new ConflictException('Error.ServiceRequestStatusConflict')
export const ServiceRequestTabNotFoundException = new NotFoundException('Error.BillTabNotFound')
export const ServiceRequestTabClosedException = new ConflictException('Error.BillTabClosed')

export type ServiceRequestDomainErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'RESTAURANT_SUSPENDED'
  | 'REQUEST_NOT_FOUND'
  | 'REQUEST_STATUS_CONFLICT'
  | 'TAB_NOT_FOUND'
  | 'TAB_CLOSED'

export class ServiceRequestDomainError extends Error {
  constructor(public readonly code: ServiceRequestDomainErrorCode) {
    super(code)
  }
}
