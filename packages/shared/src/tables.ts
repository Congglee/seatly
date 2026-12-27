import { z } from 'zod'

export const diningTableStatusValues = ['ACTIVE', 'INACTIVE'] as const

export const diningTableStatusSchema = z.enum(diningTableStatusValues)

export type DiningTableStatus = z.infer<typeof diningTableStatusSchema>

export const createTableBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên bàn').max(40, 'Tên bàn tối đa 40 ký tự'),
    capacity: z
      .number()
      .int('Sức chứa phải là số nguyên')
      .min(1, 'Sức chứa phải lớn hơn 0')
      .max(100, 'Sức chứa tối đa 100')
      .nullable()
      .optional(),
    status: diningTableStatusSchema.optional(),
  })
  .strict()

export type CreateTableBodyType = z.infer<typeof createTableBodySchema>

export const updateTableBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên bàn').max(40, 'Tên bàn tối đa 40 ký tự').optional(),
    capacity: z
      .number()
      .int('Sức chứa phải là số nguyên')
      .min(1, 'Sức chứa phải lớn hơn 0')
      .max(100, 'Sức chứa tối đa 100')
      .nullable()
      .optional(),
    status: diningTableStatusSchema.optional(),
  })
  .strict()

export type UpdateTableBodyType = z.infer<typeof updateTableBodySchema>

export const staffTableCurrentSessionSchema = z.object({
  id: z.string().uuid(),
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  elapsedMinutes: z.number().int(),
  isLongSession: z.boolean(),
  openTabCount: z.number().int().nonnegative(),
})

export type StaffTableCurrentSessionType = z.infer<typeof staffTableCurrentSessionSchema>

export const staffTableSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  capacity: z.number().int().nullable(),
  qrToken: z.string(),
  status: diningTableStatusSchema,
  currentSession: staffTableCurrentSessionSchema.nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type StaffTableType = z.infer<typeof staffTableSchema>

export const tablesResSchema = z.object({
  tables: z.array(staffTableSchema),
})

export type TablesResType = z.infer<typeof tablesResSchema>
