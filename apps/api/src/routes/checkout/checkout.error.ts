import { ConflictException, UnprocessableEntityException } from '@nestjs/common'

export const ReconciliationNoteRequiredException = new UnprocessableEntityException('Error.ReconciliationNoteRequired')
export const ReconciliationNoteNotAllowedException = new UnprocessableEntityException(
  'Error.ReconciliationNoteNotAllowed',
)
export const PaymentAlreadyExistsException = new ConflictException('Error.PaymentAlreadyExists')

export type CheckoutDomainErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'RECONCILIATION_NOTE_REQUIRED'
  | 'RECONCILIATION_NOTE_NOT_ALLOWED'
  | 'PAYMENT_ALREADY_EXISTS'

export class CheckoutDomainError extends Error {
  constructor(public readonly code: CheckoutDomainErrorCode) {
    super(code)
  }
}
