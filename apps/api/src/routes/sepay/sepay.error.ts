import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common'

export const PaymentReviewNotFoundException = new NotFoundException('Error.PaymentReviewNotFound')
export const PaymentReviewConflictException = new ConflictException('Error.PaymentReviewConflict')
export const PaymentReviewNotApplicableException = new ConflictException('Error.PaymentReviewNotApplicable')
export const BillChangedException = new ConflictException('Error.BillChanged')
export const PaymentAlreadyExistsException = new ConflictException('Error.PaymentAlreadyExists')
export const PaymentAmountLimitExceededException = new UnprocessableEntityException('Error.PaymentAmountLimitExceeded')
export const InvalidSepaySignatureException = new UnauthorizedException('Error.InvalidSepaySignature')
export const InvalidSepayPayloadException = new BadRequestException('Error.InvalidSepayPayload')
export const SepayNotConfiguredException = new ServiceUnavailableException('Error.SepayNotConfigured')

export type SepayDomainErrorCode =
  | 'REVIEW_NOT_FOUND'
  | 'REVIEW_ALREADY_RESOLVED'
  | 'REVIEW_NOT_APPLICABLE'
  | 'BILL_CHANGED'
  | 'PAYMENT_ALREADY_EXISTS'
  | 'PAYMENT_AMOUNT_LIMIT_EXCEEDED'
  | 'SESSION_NOT_OPEN'
  | 'PAYMENT_ACCOUNT_UNAVAILABLE'

export class SepayDomainError extends Error {
  constructor(public readonly code: SepayDomainErrorCode) {
    super(code)
  }
}
