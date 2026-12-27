import { createZodDto } from 'nestjs-zod'
import {
  billTabBillSchema,
  billTabCloseResultSchema,
  billTabPaymentQrResSchema,
  billTabPaymentQrSchema,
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

export class BillTabBillResDTO extends createZodDto(billTabBillSchema) {}

export class SessionCloseResultDTO extends createZodDto(sessionCloseResultSchema) {}

export class BillTabCloseResultDTO extends createZodDto(billTabCloseResultSchema) {}

export class PaymentQrResDTO extends createZodDto(paymentQrResSchema) {}

export class BillTabPaymentQrResDTO extends createZodDto(billTabPaymentQrResSchema) {}

export class PaymentQrDTO extends createZodDto(paymentQrSchema) {}

export class BillTabPaymentQrDTO extends createZodDto(billTabPaymentQrSchema) {}

export class PaymentAccountResDTO extends createZodDto(paymentAccountResSchema) {}

export class UpdatePaymentAccountBodyDTO extends createZodDto(updatePaymentAccountBodySchema) {}
