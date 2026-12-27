import { z } from 'zod'
import { paymentConfirmationSourceSchema, paymentMethodSchema, reconciliationStatusSchema } from './checkout'
import { REPORT_TIME_ZONE } from './reports'

export const reconciliationDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có định dạng YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, 'Ngày không hợp lệ')

const reconcileDateRange = (value: { from?: string; to?: string }, ctx: z.RefinementCtx) => {
  if (Boolean(value.from) !== Boolean(value.to)) {
    ctx.addIssue({
      code: 'custom',
      message: 'Cần nhập cả ngày bắt đầu và ngày kết thúc',
      path: [value.from ? 'to' : 'from'],
    })
    return
  }

  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({
      code: 'custom',
      message: 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
      path: ['to'],
    })
  }
}

export const reconciliationLedgerItemKindValues = ['PAYMENT', 'BANK_TRANSACTION', 'QR'] as const
export const reconciliationLedgerItemKindSchema = z.enum(reconciliationLedgerItemKindValues)
export type ReconciliationLedgerItemKind = z.infer<typeof reconciliationLedgerItemKindSchema>

export const reconciliationLedgerKindFilterValues = ['ALL', ...reconciliationLedgerItemKindValues] as const
export const reconciliationLedgerKindFilterSchema = z.enum(reconciliationLedgerKindFilterValues)
export type ReconciliationLedgerKindFilter = z.infer<typeof reconciliationLedgerKindFilterSchema>

export const reconciliationLedgerStatusValues = [
  'PENDING',
  'INVALIDATED',
  'WAITING_SERVICE',
  'REVIEW',
  'SUCCESS',
  'DISMISSED',
] as const
export const reconciliationLedgerStatusSchema = z.enum(reconciliationLedgerStatusValues)
export type ReconciliationLedgerStatus = z.infer<typeof reconciliationLedgerStatusSchema>

export const reconciliationLedgerStatusFilterValues = ['ALL', ...reconciliationLedgerStatusValues] as const
export const reconciliationLedgerStatusFilterSchema = z.enum(reconciliationLedgerStatusFilterValues)
export type ReconciliationLedgerStatusFilter = z.infer<typeof reconciliationLedgerStatusFilterSchema>

export const reconciliationSummaryQuerySchema = z
  .object({
    from: reconciliationDateStringSchema.optional(),
    to: reconciliationDateStringSchema.optional(),
  })
  .strict()
  .superRefine(reconcileDateRange)

export type ReconciliationSummaryQueryType = z.infer<typeof reconciliationSummaryQuerySchema>

export const reconciliationLedgerQuerySchema = z
  .object({
    from: reconciliationDateStringSchema.optional(),
    to: reconciliationDateStringSchema.optional(),
    kind: reconciliationLedgerKindFilterSchema.default('ALL'),
    status: reconciliationLedgerStatusFilterSchema.default('ALL'),
    q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').optional(),
    cursor: z.string().trim().max(512).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .superRefine(reconcileDateRange)

export type ReconciliationLedgerQueryType = z.infer<typeof reconciliationLedgerQuerySchema>

export const reconciliationPaymentSummarySchema = z.object({
  paymentCount: z.number().int().nonnegative(),
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
  differenceVnd: z.number().int(),
  exactCount: z.number().int().nonnegative(),
  underpaidCount: z.number().int().nonnegative(),
  overpaidCount: z.number().int().nonnegative(),
  cashCount: z.number().int().nonnegative(),
  cashReceivedVnd: z.number().int(),
  transferCount: z.number().int().nonnegative(),
  transferReceivedVnd: z.number().int(),
  manualCount: z.number().int().nonnegative(),
  sepayCount: z.number().int().nonnegative(),
})

export type ReconciliationPaymentSummaryType = z.infer<typeof reconciliationPaymentSummarySchema>

export const reconciliationPendingSummarySchema = z.object({
  waitingServiceCount: z.number().int().nonnegative(),
  waitingServiceAmountVnd: z.number().int(),
  reviewCount: z.number().int().nonnegative(),
  reviewAmountVnd: z.number().int(),
  pendingQrCount: z.number().int().nonnegative(),
  pendingQrAmountVnd: z.number().int(),
})

export type ReconciliationPendingSummaryType = z.infer<typeof reconciliationPendingSummarySchema>

export const reconciliationSummarySchema = z.object({
  range: z.object({
    from: reconciliationDateStringSchema.nullable(),
    to: reconciliationDateStringSchema.nullable(),
    timeZone: z.literal(REPORT_TIME_ZONE),
  }),
  payments: reconciliationPaymentSummarySchema,
  pending: reconciliationPendingSummarySchema,
})

export type ReconciliationSummaryType = z.infer<typeof reconciliationSummarySchema>

export const reconciliationLedgerItemSchema = z.object({
  id: z.string().uuid(),
  kind: reconciliationLedgerItemKindSchema,
  status: reconciliationLedgerStatusSchema,
  eventAt: z.iso.datetime(),
  amountVnd: z.string().regex(/^\d+$/),
  amountDueVnd: z.number().int().nullable(),
  amountReceivedVnd: z.number().int().nullable(),
  reconciliation: reconciliationStatusSchema.nullable(),
  reconciliationNote: z.string().nullable(),
  paymentMethod: paymentMethodSchema.nullable(),
  confirmationSource: paymentConfirmationSourceSchema.nullable(),
  confirmedByName: z.string().nullable(),
  confirmedAt: z.iso.datetime().nullable(),
  transferCode: z.string().nullable(),
  paymentReference: z.string().nullable(),
  gateway: z.string().nullable(),
  accountLast4: z.string().nullable(),
  accountMatched: z.boolean().nullable(),
  providerTransactionId: z.string().nullable(),
  occurredAt: z.iso.datetime().nullable(),
  receivedAt: z.iso.datetime().nullable(),
  reasonCode: z.string().nullable(),
  waitingStartedAt: z.iso.datetime().nullable(),
  resolvedAt: z.iso.datetime().nullable(),
  resolvedByName: z.string().nullable(),
  resolutionNote: z.string().nullable(),
  qrVersion: z.number().int().nullable(),
  qrInvalidatedAt: z.iso.datetime().nullable(),
  sessionId: z.string().uuid().nullable(),
  tabId: z.string().uuid().nullable().optional(),
  tabLabel: z.string().nullable().optional(),
  tableName: z.string().nullable(),
  guestDisplayName: z.string().nullable(),
  sessionStatus: z.enum(['OPEN', 'CLOSED']).nullable(),
})

export type ReconciliationLedgerItemType = z.infer<typeof reconciliationLedgerItemSchema>

export const reconciliationLedgerResSchema = z.object({
  items: z.array(reconciliationLedgerItemSchema),
  nextCursor: z.string().nullable(),
})

export type ReconciliationLedgerResType = z.infer<typeof reconciliationLedgerResSchema>
