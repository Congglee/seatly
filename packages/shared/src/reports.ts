import { z } from 'zod'

export const REPORT_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const reportDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có định dạng YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, 'Ngày không hợp lệ')

export const reportOverviewQuerySchema = z
  .object({
    from: reportDateStringSchema,
    to: reportDateStringSchema,
  })
  .strict()
  .refine(({ from, to }) => from <= to, {
    message: 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc',
    path: ['to'],
  })

export type ReportOverviewQueryType = z.infer<typeof reportOverviewQuerySchema>

export const reportReconciliationStatusValues = ['EXACT', 'UNDERPAID', 'OVERPAID', 'ABANDONED_UNPAID'] as const

export const reportReconciliationStatusSchema = z.enum(reportReconciliationStatusValues)

export type ReportReconciliationStatusType = z.infer<typeof reportReconciliationStatusSchema>

export const reportDailyRevenueSchema = z.object({
  date: reportDateStringSchema,
  revenueVnd: z.number().int(),
  paidSessionCount: z.number().int(),
})

export type ReportDailyRevenueType = z.infer<typeof reportDailyRevenueSchema>

export const reportReconciliationRowSchema = z.object({
  status: reportReconciliationStatusSchema,
  sessionCount: z.number().int(),
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
})

export type ReportReconciliationRowType = z.infer<typeof reportReconciliationRowSchema>

export const reportTopDishSchema = z.object({
  menuItemId: z.string().uuid(),
  name: z.string(),
  quantity: z.number().int(),
})

export type ReportTopDishType = z.infer<typeof reportTopDishSchema>

export const reportSummarySchema = z.object({
  revenueVnd: z.number().int(),
  paidSessionCount: z.number().int(),
  closedSessionCount: z.number().int(),
  averageRevenuePerPaidSessionVnd: z.number().int(),
  openSessionCount: z.number().int(),
  pendingItemCount: z.number().int(),
})

export type ReportSummaryType = z.infer<typeof reportSummarySchema>

export const reportOverviewSchema = z.object({
  range: z.object({
    from: reportDateStringSchema,
    to: reportDateStringSchema,
    timeZone: z.literal(REPORT_TIME_ZONE),
  }),
  summary: reportSummarySchema,
  dailyRevenue: z.array(reportDailyRevenueSchema),
  reconciliation: z.array(reportReconciliationRowSchema),
  topDishes: z.array(reportTopDishSchema),
})

export type ReportOverviewType = z.infer<typeof reportOverviewSchema>
