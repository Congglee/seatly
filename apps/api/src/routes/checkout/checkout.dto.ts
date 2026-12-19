import { createZodDto } from 'nestjs-zod'
import { confirmCashPaymentBodySchema, sessionBillSchema, sessionCloseResultSchema } from './checkout.model'

export class ConfirmCashPaymentBodyDTO extends createZodDto(confirmCashPaymentBodySchema) {}

export class SessionBillResDTO extends createZodDto(sessionBillSchema) {}

export class SessionCloseResultDTO extends createZodDto(sessionCloseResultSchema) {}
