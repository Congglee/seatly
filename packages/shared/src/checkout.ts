import { z } from 'zod'
import { orderItemOptionSchema, orderItemStatusSchema } from './orders'

export const paymentMethodValues = ['CASH', 'VIETQR'] as const

export const paymentMethodSchema = z.enum(paymentMethodValues)
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const reconciliationStatusValues = ['EXACT', 'UNDERPAID', 'OVERPAID'] as const

export const reconciliationStatusSchema = z.enum(reconciliationStatusValues)
export type ReconciliationStatus = z.infer<typeof reconciliationStatusSchema>

export const sessionCloseReasonValues = ['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID', 'VOIDED'] as const

export const sessionCloseReasonSchema = z.enum(sessionCloseReasonValues)
export type SessionCloseReason = z.infer<typeof sessionCloseReasonSchema>

export const billItemSchema = z.object({
  id: z.string().uuid(),
  batchId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  nameSnapshot: z.string(),
  unitPriceVnd: z.number().int(),
  quantity: z.number().int(),
  note: z.string().nullable(),
  status: orderItemStatusSchema,
  isUnserved: z.boolean(),
  lineTotalVnd: z.number().int(),
  options: z.array(orderItemOptionSchema),
  createdAt: z.iso.datetime(),
})

export type BillItemType = z.infer<typeof billItemSchema>

export const sessionBillSchema = z.object({
  sessionId: z.string().uuid(),
  tableId: z.string().uuid(),
  tableName: z.string(),
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  status: z.enum(['OPEN', 'CLOSED']),
  items: z.array(billItemSchema),
  amountDueVnd: z.number().int(),
  itemCount: z.number().int(),
  unservedItemCount: z.number().int(),
})

export type SessionBillType = z.infer<typeof sessionBillSchema>

export const confirmCashPaymentBodySchema = z
  .object({
    method: z.literal('CASH'),
    amountReceivedVnd: z.number().int('Số tiền thực nhận phải là số nguyên').min(0, 'Số tiền thực nhận không được âm'),
    reconciliationNote: z.string().trim().max(200, 'Lý do tối đa 200 ký tự').nullable().optional(),
  })
  .strict()

export type ConfirmCashPaymentBodyType = z.infer<typeof confirmCashPaymentBodySchema>

export const paymentSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  method: paymentMethodSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
  reconciliation: reconciliationStatusSchema,
  reconciliationNote: z.string().nullable(),
  confirmedAt: z.iso.datetime(),
  confirmedByName: z.string(),
})

export type PaymentType = z.infer<typeof paymentSchema>

export const sessionCloseResultSchema = z.object({
  sessionId: z.string().uuid(),
  status: z.literal('CLOSED'),
  closeReason: z.enum(['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID']),
  closedAt: z.iso.datetime(),
  closedByName: z.string(),
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int().nullable(),
  payment: paymentSchema.nullable(),
})

export type SessionCloseResultType = z.infer<typeof sessionCloseResultSchema>
