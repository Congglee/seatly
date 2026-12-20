import { z } from 'zod'
import { MAX_VND_AMOUNT } from './orders'

export const cashierShiftStatusValues = ['OPEN', 'CLOSED'] as const

export const cashierShiftStatusSchema = z.enum(cashierShiftStatusValues)

export type CashierShiftStatusType = z.infer<typeof cashierShiftStatusSchema>

const vndAmountSchema = z
  .number()
  .int('Số tiền phải là số nguyên')
  .min(0, 'Số tiền không được âm')
  .max(MAX_VND_AMOUNT, 'Số tiền vượt giới hạn cho phép')

export const cashierShiftSchema = z.object({
  id: z.string().uuid(),
  status: cashierShiftStatusSchema,
  openingCashVnd: z.number().int(),
  cashRevenueVnd: z.number().int(),
  transferRevenueVnd: z.number().int(),
  totalRevenueVnd: z.number().int(),
  expectedCashVnd: z.number().int(),
  countedCashVnd: z.number().int().nullable(),
  cashDifferenceVnd: z.number().int().nullable(),
  differenceReason: z.string().nullable(),
  paymentCount: z.number().int(),
  openedAt: z.iso.datetime(),
  openedByName: z.string(),
  closedAt: z.iso.datetime().nullable(),
  closedByName: z.string().nullable(),
  canClose: z.boolean(),
})

export type CashierShiftType = z.infer<typeof cashierShiftSchema>

export const cashierShiftPendingSepaySchema = z.object({
  count: z.number().int().min(0),
  amountVnd: z.number().int().min(0),
})

export type CashierShiftPendingSepayType = z.infer<typeof cashierShiftPendingSepaySchema>

export const currentCashierShiftResSchema = z.object({
  shift: cashierShiftSchema.nullable(),
  pendingSepay: cashierShiftPendingSepaySchema,
})

export type CurrentCashierShiftResType = z.infer<typeof currentCashierShiftResSchema>

export const openCashierShiftBodySchema = z
  .object({
    openingCashVnd: vndAmountSchema,
  })
  .strict()

export type OpenCashierShiftBodyType = z.infer<typeof openCashierShiftBodySchema>

export const closeCashierShiftBodySchema = z
  .object({
    countedCashVnd: vndAmountSchema,
    differenceReason: z.string().trim().max(200, 'Lý do tối đa 200 ký tự').nullable().optional(),
  })
  .strict()

export type CloseCashierShiftBodyType = z.infer<typeof closeCashierShiftBodySchema>

export const listCashierShiftsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()

export type ListCashierShiftsQueryType = z.infer<typeof listCashierShiftsQuerySchema>

export const listCashierShiftsResSchema = z.object({
  shifts: z.array(cashierShiftSchema),
})

export type ListCashierShiftsResType = z.infer<typeof listCashierShiftsResSchema>
