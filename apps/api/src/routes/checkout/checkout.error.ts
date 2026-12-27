import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common'

export const ReconciliationNoteRequiredException = new UnprocessableEntityException('Error.ReconciliationNoteRequired')
export const ReconciliationNoteNotAllowedException = new UnprocessableEntityException(
  'Error.ReconciliationNoteNotAllowed',
)
export const PaymentAlreadyExistsException = new ConflictException('Error.PaymentAlreadyExists')
export const PaymentAccountUnavailableException = new UnprocessableEntityException('Error.PaymentAccountUnavailable')
export const PaymentQrTransferPendingException = new ConflictException('Error.PaymentQrTransferPending')
export const PaymentUnderReviewException = new ConflictException('Error.PaymentUnderReview')
export const PaymentQrRequiredException = new UnprocessableEntityException('Error.PaymentQrRequired')
export const BillChangedException = new ConflictException('Error.BillChanged')
export const PaymentAmountLimitExceededException = new UnprocessableEntityException('Error.PaymentAmountLimitExceeded')
export const PaymentQrInvalidException = new ConflictException('Error.PaymentQrInvalid')
export const PaymentQrNotFoundException = new NotFoundException('Error.PaymentQrNotFound')
export const PaymentQrAmountInvalidException = new UnprocessableEntityException('Error.PaymentQrAmountInvalid')
export const PaymentTabNotFoundException = new NotFoundException('Error.BillTabNotFound')
export const PaymentTabClosedException = new ConflictException('Error.BillTabClosed')

export type CheckoutDomainErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'TAB_NOT_FOUND'
  | 'TAB_CLOSED'
  | 'RESTAURANT_SUSPENDED'
  | 'RECONCILIATION_NOTE_REQUIRED'
  | 'RECONCILIATION_NOTE_NOT_ALLOWED'
  | 'PAYMENT_ALREADY_EXISTS'
  | 'PAYMENT_ACCOUNT_UNAVAILABLE'
  | 'PAYMENT_QR_TRANSFER_PENDING'
  | 'PAYMENT_UNDER_REVIEW'
  | 'PAYMENT_QR_REQUIRED'
  | 'PAYMENT_QR_INVALID'
  | 'PAYMENT_QR_NOT_FOUND'
  | 'PAYMENT_QR_AMOUNT_INVALID'
  | 'BILL_CHANGED'
  | 'PAYMENT_AMOUNT_LIMIT_EXCEEDED'

export class CheckoutDomainError extends Error {
  constructor(public readonly code: CheckoutDomainErrorCode) {
    super(code)
  }
}
