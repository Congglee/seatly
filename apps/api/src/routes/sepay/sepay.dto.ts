import { createZodDto } from 'nestjs-zod'
import {
  paymentReviewListQuerySchema,
  paymentReviewListResSchema,
  resolvePaymentReviewBodySchema,
  resolvePaymentReviewResSchema,
} from './sepay.model'

export class PaymentReviewListQueryDTO extends createZodDto(paymentReviewListQuerySchema) {}

export class PaymentReviewListResDTO extends createZodDto(paymentReviewListResSchema) {}

export class ResolvePaymentReviewBodyDTO extends createZodDto(resolvePaymentReviewBodySchema) {}

export class ResolvePaymentReviewResDTO extends createZodDto(resolvePaymentReviewResSchema) {}
