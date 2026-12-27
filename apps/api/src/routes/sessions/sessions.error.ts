import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'

export const GuestQrInvalidException = new NotFoundException('Error.InvalidQrToken')
export const TableInactiveException = new ConflictException('Error.TableInactive')
export const SessionRestaurantSuspendedException = new ForbiddenException('Error.RestaurantSuspended')
export const SessionNotFoundException = new NotFoundException('Error.SessionNotFound')
export const SessionClosedException = new ConflictException('Error.SessionClosed')
export const SessionAlreadyOpenException = new ConflictException('Error.SessionAlreadyOpen')
export const SessionTableNotFoundException = new NotFoundException('Error.TableNotFound')
export const TableOccupiedException = new ConflictException('Error.TableOccupied')
export const SessionAlreadyAtTableException = new ConflictException('Error.SessionAlreadyAtTable')
export const BillTabNotFoundException = new NotFoundException('Error.BillTabNotFound')
export const BillTabClosedException = new ConflictException('Error.BillTabClosed')

export type SessionDomainErrorCode =
  | 'INVALID_QR'
  | 'TABLE_INACTIVE'
  | 'RESTAURANT_SUSPENDED'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_OCCUPIED'
  | 'SESSION_ALREADY_OPEN'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'SAME_TABLE'
  | 'TAB_NOT_FOUND'
  | 'TAB_CLOSED'

export class SessionDomainError extends Error {
  constructor(public readonly code: SessionDomainErrorCode) {
    super(code)
  }
}
