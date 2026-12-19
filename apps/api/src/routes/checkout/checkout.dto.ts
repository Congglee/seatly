import { createZodDto } from 'nestjs-zod'
import {
  confirmPaymentBodySchema,
  paymentAccountResSchema,
  paymentQrResSchema,
  paymentQrSchema,
  sessionBillSchema,
  sessionCloseResultSchema,
  updatePaymentAccountBodySchema,
} from './checkout.model'

export class ConfirmPaymentBodyDTO extends createZodDto(confirmPaymentBodySchema) {}

export class SessionBillResDTO extends createZodDto(sessionBillSchema) {}

export class SessionCloseResultDTO extends createZodDto(sessionCloseResultSchema) {}

export class PaymentQrResDTO extends createZodDto(paymentQrResSchema) {}

export class PaymentQrDTO extends createZodDto(paymentQrSchema) {}

export class PaymentAccountResDTO extends createZodDto(paymentAccountResSchema) {}

export class UpdatePaymentAccountBodyDTO extends createZodDto(updatePaymentAccountBodySchema) {}
