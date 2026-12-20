import { ConflictException, ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common'

export const CashierShiftAlreadyOpenException = new ConflictException('Error.CashierShiftAlreadyOpen')
export const CashierShiftNotFoundException = new NotFoundException('Error.CashierShiftNotFound')
export const CashierShiftAlreadyClosedException = new ConflictException('Error.CashierShiftAlreadyClosed')
export const CashierShiftCloseForbiddenException = new ForbiddenException('Error.CashierShiftCloseForbidden')
export const CashierShiftDifferenceReasonRequiredException = new UnprocessableEntityException(
  'Error.CashierShiftDifferenceReasonRequired',
)
export const CashierShiftDifferenceReasonNotAllowedException = new UnprocessableEntityException(
  'Error.CashierShiftDifferenceReasonNotAllowed',
)
export const CashierShiftAmountLimitExceededException = new UnprocessableEntityException(
  'Error.CashierShiftAmountLimitExceeded',
)
export const CashierShiftRestaurantSuspendedException = new ForbiddenException('Error.RestaurantSuspended')

export type CashierShiftDomainErrorCode =
  | 'RESTAURANT_SUSPENDED'
  | 'SHIFT_ALREADY_OPEN'
  | 'SHIFT_NOT_FOUND'
  | 'SHIFT_ALREADY_CLOSED'
  | 'SHIFT_CLOSE_FORBIDDEN'
  | 'DIFFERENCE_REASON_REQUIRED'
  | 'DIFFERENCE_REASON_NOT_ALLOWED'
  | 'SHIFT_AMOUNT_LIMIT_EXCEEDED'

export class CashierShiftDomainError extends Error {
  constructor(public readonly code: CashierShiftDomainErrorCode) {
    super(code)
  }
}
