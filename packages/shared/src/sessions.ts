import { z } from 'zod'
import { paymentMethodSchema, reconciliationStatusSchema, settlementStatusSchema } from './checkout'

export const sessionOpenedByTypeSchema = z.enum(['GUEST', 'OWNER', 'EMPLOYEE'])

export type SessionOpenedByType = z.infer<typeof sessionOpenedByTypeSchema>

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
