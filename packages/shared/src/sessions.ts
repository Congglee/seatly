import { z } from 'zod'
import {
  paymentMethodSchema,
  reconciliationStatusSchema,
  sessionCloseReasonSchema,
  sessionCloseSourceSchema,
  settlementStatusSchema,
} from './checkout'

export const sessionOpenedByTypeSchema = z.enum(['GUEST', 'OWNER', 'EMPLOYEE'])

export type SessionOpenedByType = z.infer<typeof sessionOpenedByTypeSchema>

export const sessionStatusSchema = z.enum(['OPEN', 'CLOSED'])

export type SessionStatus = z.infer<typeof sessionStatusSchema>

const guestDisplayNameInputSchema = z.string().trim().max(50, 'Tên hiển thị tối đa 50 ký tự').nullable().optional()

export const guestOpenSessionBodySchema = z
  .object({
    qrToken: z.string().trim().min(1, 'Mã QR không hợp lệ').max(64, 'Mã QR không hợp lệ'),
    guestDisplayName: guestDisplayNameInputSchema,
  })
  .strict()

export type GuestOpenSessionBodyType = z.infer<typeof guestOpenSessionBodySchema>

export const guestTablePreviewSchema = z.object({
  table: z.object({
    id: z.string().uuid(),
    name: z.string(),
    capacity: z.number().int().nullable(),
  }),
  openSession: z
    .object({
      id: z.string().uuid(),
      guestDisplayName: z.string().nullable(),
      openedAt: z.iso.datetime(),
    })
    .nullable(),
})

export type GuestTablePreviewType = z.infer<typeof guestTablePreviewSchema>

export const sessionDetailSchema = z.object({
  id: z.string().uuid(),
  restaurant: z.object({
    id: z.string().uuid(),
    name: z.string(),
    sessionWarningMinutes: z.number().int(),
  }),
  table: z.object({
    id: z.string().uuid(),
    name: z.string(),
    capacity: z.number().int().nullable(),
  }),
  status: z.enum(['OPEN', 'CLOSED']),
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  openedByType: sessionOpenedByTypeSchema,
  elapsedMinutes: z.number().int(),
  isLongSession: z.boolean(),
  sessionWarningMinutes: z.number().int(),
  unpaidItemCount: z.number().int(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
})

export type SessionDetailType = z.infer<typeof sessionDetailSchema>

export const guestOpenSessionResSchema = sessionDetailSchema.extend({
  guestSessionToken: z.string(),
  guestSessionTokenExpiresAt: z.iso.datetime(),
})

export type GuestOpenSessionResType = z.infer<typeof guestOpenSessionResSchema>

export const guestPaymentResultPaymentSchema = z.object({
  method: paymentMethodSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
  reconciliation: reconciliationStatusSchema,
  confirmedAt: z.iso.datetime(),
})

export type GuestPaymentResultPaymentType = z.infer<typeof guestPaymentResultPaymentSchema>

export const guestPaymentResultSchema = z.object({
  sessionId: z.string().uuid(),
  status: z.enum(['OPEN', 'PAID', 'CLOSED']),
  tableName: z.string(),
  guestDisplayName: z.string().nullable(),
  closedAt: z.iso.datetime().nullable(),
  payment: guestPaymentResultPaymentSchema.nullable(),
})

export type GuestPaymentResultType = z.infer<typeof guestPaymentResultSchema>

export const staffOpenSessionBodySchema = z
  .object({
    tableId: z.string().uuid('Bàn không hợp lệ'),
    guestDisplayName: guestDisplayNameInputSchema,
  })
  .strict()

export type StaffOpenSessionBodyType = z.infer<typeof staffOpenSessionBodySchema>

export const updateSessionDisplayNameBodySchema = z
  .object({
    guestDisplayName: z.string().trim().min(1, 'Vui lòng nhập tên hiển thị').max(50, 'Tên hiển thị tối đa 50 ký tự'),
  })
  .strict()

export type UpdateSessionDisplayNameBodyType = z.infer<typeof updateSessionDisplayNameBodySchema>

export const moveSessionTableBodySchema = z
  .object({
    tableId: z.string().uuid('Bàn không hợp lệ'),
  })
  .strict()

export type MoveSessionTableBodyType = z.infer<typeof moveSessionTableBodySchema>

export const billTabSummarySchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  number: z.number().int().positive(),
  label: z.string(),
  status: sessionStatusSchema,
  openedAt: z.iso.datetime(),
  closedAt: z.iso.datetime().nullable(),
  closeReason: sessionCloseReasonSchema.nullable(),
  closeSource: sessionCloseSourceSchema.nullable(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
  unpaidItemCount: z.number().int().nonnegative(),
})

export type BillTabSummaryType = z.infer<typeof billTabSummarySchema>

export const guestTablePreviewTabSchema = z.object({
  id: z.string().uuid(),
  number: z.number().int().positive(),
  label: z.string(),
  openedAt: z.iso.datetime(),
})

export type GuestTablePreviewTabType = z.infer<typeof guestTablePreviewTabSchema>

export const guestTablePreviewWithTabsSchema = z.object({
  table: z.object({
    id: z.string().uuid(),
    name: z.string(),
    capacity: z.number().int().nullable(),
  }),
  openSession: z
    .object({
      id: z.string().uuid(),
      guestDisplayName: z.string().nullable(),
      openedAt: z.iso.datetime(),
      tabs: z.array(guestTablePreviewTabSchema),
    })
    .nullable(),
})

export type GuestTablePreviewWithTabsType = z.infer<typeof guestTablePreviewWithTabsSchema>

export const billTabLabelSchema = z
  .string()
  .trim()
  .min(1, 'Tên nhóm không được để trống')
  .max(50, 'Tên nhóm tối đa 50 ký tự')

export const createBillTabBodySchema = z
  .object({
    label: billTabLabelSchema.optional(),
  })
  .strict()

export type CreateBillTabBodyType = z.infer<typeof createBillTabBodySchema>

export const renameBillTabBodySchema = z
  .object({
    label: billTabLabelSchema,
  })
  .strict()

export type RenameBillTabBodyType = z.infer<typeof renameBillTabBodySchema>

export const guestTabDetailSchema = z.object({
  session: z.object({
    id: z.string().uuid(),
    restaurant: z.object({
      id: z.string().uuid(),
      name: z.string(),
      sessionWarningMinutes: z.number().int(),
    }),
    table: z.object({
      id: z.string().uuid(),
      name: z.string(),
      capacity: z.number().int().nullable(),
    }),
    status: sessionStatusSchema,
    guestDisplayName: z.string().nullable(),
    openedAt: z.iso.datetime(),
    openedByType: sessionOpenedByTypeSchema,
    elapsedMinutes: z.number().int(),
    isLongSession: z.boolean(),
  }),
  tab: billTabSummarySchema,
})

export type GuestTabDetailType = z.infer<typeof guestTabDetailSchema>

export const guestTabEntryResSchema = guestTabDetailSchema.extend({
  guestSessionToken: z.string(),
  guestSessionTokenExpiresAt: z.iso.datetime(),
})

export type GuestTabEntryResType = z.infer<typeof guestTabEntryResSchema>

export const staffSessionDetailSchema = z.object({
  id: z.string().uuid(),
  restaurant: z.object({
    id: z.string().uuid(),
    name: z.string(),
    sessionWarningMinutes: z.number().int(),
  }),
  table: z.object({
    id: z.string().uuid(),
    name: z.string(),
    capacity: z.number().int().nullable(),
  }),
  status: sessionStatusSchema,
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  openedByType: sessionOpenedByTypeSchema,
  elapsedMinutes: z.number().int(),
  isLongSession: z.boolean(),
  sessionWarningMinutes: z.number().int(),
  tabs: z.array(billTabSummarySchema),
})

export type StaffSessionDetailType = z.infer<typeof staffSessionDetailSchema>

export const guestTabPaymentResultSchema = z.object({
  tabId: z.string().uuid(),
  sessionId: z.string().uuid(),
  tabLabel: z.string(),
  tableName: z.string(),
  status: z.enum(['OPEN', 'PAID', 'CLOSED']),
  closedAt: z.iso.datetime().nullable(),
  payment: guestPaymentResultPaymentSchema.nullable(),
})

export type GuestTabPaymentResultType = z.infer<typeof guestTabPaymentResultSchema>
