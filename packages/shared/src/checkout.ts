import { z } from 'zod'
import { MAX_VND_AMOUNT, orderItemOptionSchema, orderItemStatusSchema } from './orders'

export const paymentMethodValues = ['CASH', 'VIETQR'] as const

export const paymentMethodSchema = z.enum(paymentMethodValues)
export type PaymentMethod = z.infer<typeof paymentMethodSchema>

export const reconciliationStatusValues = ['EXACT', 'UNDERPAID', 'OVERPAID'] as const

export const reconciliationStatusSchema = z.enum(reconciliationStatusValues)
export type ReconciliationStatus = z.infer<typeof reconciliationStatusSchema>

export const paymentConfirmationSourceValues = ['MANUAL', 'SEPAY'] as const

export const paymentConfirmationSourceSchema = z.enum(paymentConfirmationSourceValues)
export type PaymentConfirmationSource = z.infer<typeof paymentConfirmationSourceSchema>

export const sessionCloseSourceValues = ['MANUAL', 'SEPAY'] as const

export const sessionCloseSourceSchema = z.enum(sessionCloseSourceValues)
export type SessionCloseSource = z.infer<typeof sessionCloseSourceSchema>

export const settlementStatusValues = ['UNCONFIRMED', 'WAITING_SERVICE', 'REVIEW', 'PAID'] as const

export const settlementStatusSchema = z.enum(settlementStatusValues)
export type SettlementStatus = z.infer<typeof settlementStatusSchema>

export const sepayTransactionStatusValues = ['WAITING_SERVICE', 'REVIEW', 'APPLIED', 'DISMISSED'] as const

export const sepayTransactionStatusSchema = z.enum(sepayTransactionStatusValues)
export type SepayTransactionStatus = z.infer<typeof sepayTransactionStatusSchema>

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

export const paymentTransferReportSchema = z.object({
  qrId: z.string().uuid(),
  version: z.number().int(),
  amountVnd: z.number().int(),
  transferReportedAt: z.iso.datetime(),
  invalidatedAt: z.iso.datetime().nullable(),
})

export type PaymentTransferReportType = z.infer<typeof paymentTransferReportSchema>

export const sessionBillSchema = z.object({
  sessionId: z.string().uuid(),
  tableId: z.string().uuid(),
  tableName: z.string(),
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  status: z.enum(['OPEN', 'CLOSED']),
  billVersion: z.string(),
  items: z.array(billItemSchema),
  amountDueVnd: z.number().int(),
  itemCount: z.number().int(),
  unservedItemCount: z.number().int(),
  pendingTransfer: paymentTransferReportSchema.nullable(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
})

export type SessionBillType = z.infer<typeof sessionBillSchema>

export const confirmPaymentBodySchema = z
  .object({
    method: paymentMethodSchema,
    billVersion: z.string().min(1, 'Thiếu phiên bản bill'),
    amountReceivedVnd: z
      .number()
      .int('Số tiền thực nhận phải là số nguyên')
      .min(0, 'Số tiền thực nhận không được âm')
      .max(MAX_VND_AMOUNT, 'Số tiền thực nhận vượt giới hạn cho phép'),
    reconciliationNote: z.string().trim().max(200, 'Lý do tối đa 200 ký tự').nullable().optional(),
  })
  .strict()

export type ConfirmPaymentBodyType = z.infer<typeof confirmPaymentBodySchema>

export const paymentQrSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  paymentReference: z.string(),
  version: z.number().int(),
  amountVnd: z.number().int(),
  payload: z.string(),
  transferReportedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  invalidatedAt: z.iso.datetime().nullable(),
})

export type PaymentQrType = z.infer<typeof paymentQrSchema>

export const paymentQrResSchema = z.object({
  sessionId: z.string().uuid(),
  paymentReference: z.string().nullable(),
  qr: paymentQrSchema.nullable(),
  pendingTransfer: paymentTransferReportSchema.nullable(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
})

export type PaymentQrResType = z.infer<typeof paymentQrResSchema>

export const paymentAccountSchema = z.object({
  bankBin: z.string(),
  accountNumber: z.string(),
  accountHolderName: z.string(),
  isEnabled: z.boolean(),
  updatedAt: z.iso.datetime(),
})

export type PaymentAccountType = z.infer<typeof paymentAccountSchema>

export const paymentAccountResSchema = z.object({
  account: paymentAccountSchema.nullable(),
})

export type PaymentAccountResType = z.infer<typeof paymentAccountResSchema>

export const updatePaymentAccountBodySchema = z
  .object({
    bankBin: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Mã BIN ngân hàng phải gồm 6 chữ số'),
    accountNumber: z
      .string()
      .trim()
      .regex(/^\d{6,19}$/, 'Số tài khoản phải gồm 6-19 chữ số'),
    accountHolderName: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tên chủ tài khoản')
      .max(120, 'Tên chủ tài khoản tối đa 120 ký tự'),
    isEnabled: z.boolean(),
  })
  .strict()

export type UpdatePaymentAccountBodyType = z.infer<typeof updatePaymentAccountBodySchema>

export const paymentSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  method: paymentMethodSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
  reconciliation: reconciliationStatusSchema,
  reconciliationNote: z.string().nullable(),
  confirmedAt: z.iso.datetime(),
  confirmedByName: z.string().nullable(),
  confirmationSource: paymentConfirmationSourceSchema,
})

export type PaymentType = z.infer<typeof paymentSchema>

export const sessionCloseResultSchema = z.object({
  sessionId: z.string().uuid(),
  status: z.literal('CLOSED'),
  closeReason: z.enum(['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID']),
  closedAt: z.iso.datetime(),
  closedByName: z.string().nullable(),
  closeSource: sessionCloseSourceSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int().nullable(),
  payment: paymentSchema.nullable(),
})

export type SessionCloseResultType = z.infer<typeof sessionCloseResultSchema>

export const paymentReviewListQuerySchema = z
  .object({
    status: z.literal('REVIEW').default('REVIEW'),
    cursor: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()

export type PaymentReviewListQueryType = z.infer<typeof paymentReviewListQuerySchema>

export const paymentReviewItemSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid().nullable(),
  tabId: z.string().uuid().nullable().optional(),
  tabLabel: z.string().nullable().optional(),
  tableName: z.string().nullable(),
  sessionStatus: z.enum(['OPEN', 'CLOSED']).nullable(),
  billAmountDueVnd: z.number().int().nullable(),
  billUnservedItemCount: z.number().int().nullable(),
  billVersion: z.string().nullable(),
  amountVnd: z.string().regex(/^\d+$/),
  gateway: z.string(),
  accountLast4: z.string(),
  accountMatched: z.boolean(),
  transferCode: z.string().nullable(),
  status: sepayTransactionStatusSchema,
  reasonCode: z.string().nullable(),
  occurredAt: z.iso.datetime(),
  receivedAt: z.iso.datetime(),
  waitingStartedAt: z.iso.datetime().nullable(),
  resolvedAt: z.iso.datetime().nullable(),
  resolvedByName: z.string().nullable(),
  resolutionNote: z.string().nullable(),
})

export type PaymentReviewItemType = z.infer<typeof paymentReviewItemSchema>

export const paymentReviewListResSchema = z.object({
  items: z.array(paymentReviewItemSchema),
  nextCursor: z.string().uuid().nullable(),
})

export type PaymentReviewListResType = z.infer<typeof paymentReviewListResSchema>

export const resolvePaymentReviewBodySchema = z
  .object({
    action: z.enum(['APPLY', 'DISMISS']),
    reason: z.string().trim().min(1, 'Vui lòng nhập lý do xử lý').max(200, 'Lý do tối đa 200 ký tự'),
    billVersion: z.string().min(1, 'Thiếu phiên bản bill').optional(),
  })
  .strict()
  .refine((body) => body.action === 'DISMISS' || Boolean(body.billVersion), {
    message: 'Thiếu phiên bản bill',
    path: ['billVersion'],
  })

export type ResolvePaymentReviewBodyType = z.infer<typeof resolvePaymentReviewBodySchema>

export const resolvePaymentReviewResSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['APPLIED', 'DISMISSED']),
  sessionId: z.string().uuid().nullable(),
  tabId: z.string().uuid().nullable().optional(),
  tabStatus: z.enum(['OPEN', 'CLOSED']).nullable().optional(),
  sessionStatus: z.enum(['OPEN', 'CLOSED']).nullable(),
  orderingPaused: z.boolean().nullable(),
  settlementStatus: settlementStatusSchema.nullable(),
  paymentId: z.string().uuid().nullable(),
})

export type ResolvePaymentReviewResType = z.infer<typeof resolvePaymentReviewResSchema>

export const billTabBillSchema = z.object({
  tabId: z.string().uuid(),
  sessionId: z.string().uuid(),
  sessionStatus: z.enum(['OPEN', 'CLOSED']),
  tableId: z.string().uuid(),
  tableName: z.string(),
  sessionDisplayName: z.string().nullable(),
  tabNumber: z.number().int().positive(),
  tabLabel: z.string(),
  tabStatus: z.enum(['OPEN', 'CLOSED']),
  openedAt: z.iso.datetime(),
  billVersion: z.string(),
  items: z.array(billItemSchema),
  amountDueVnd: z.number().int(),
  itemCount: z.number().int(),
  unservedItemCount: z.number().int(),
  pendingTransfer: paymentTransferReportSchema.nullable(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
})

export type BillTabBillType = z.infer<typeof billTabBillSchema>

export const billTabPaymentSchema = paymentSchema.extend({
  tabId: z.string().uuid(),
})

export type BillTabPaymentType = z.infer<typeof billTabPaymentSchema>

export const billTabCloseResultSchema = z.object({
  tabId: z.string().uuid(),
  sessionId: z.string().uuid(),
  sessionStatus: z.enum(['OPEN', 'CLOSED']),
  tabStatus: z.literal('CLOSED'),
  closeReason: z.enum(['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID']),
  closedAt: z.iso.datetime(),
  closedByName: z.string().nullable(),
  closeSource: sessionCloseSourceSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int().nullable(),
  payment: billTabPaymentSchema.nullable(),
})

export type BillTabCloseResultType = z.infer<typeof billTabCloseResultSchema>

export const billTabPaymentQrSchema = paymentQrSchema.extend({
  tabId: z.string().uuid(),
})

export type BillTabPaymentQrType = z.infer<typeof billTabPaymentQrSchema>

export const billTabPaymentQrResSchema = paymentQrResSchema.extend({
  tabId: z.string().uuid(),
  qr: billTabPaymentQrSchema.nullable(),
})

export type BillTabPaymentQrResType = z.infer<typeof billTabPaymentQrResSchema>
