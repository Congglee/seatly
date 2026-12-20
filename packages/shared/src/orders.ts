import { z } from 'zod'

export const MAX_VND_AMOUNT = 2_147_483_647

export const orderItemStatusValues = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'REJECTED',
  'CANCELLED',
] as const

export const orderItemStatusSchema = z.enum(orderItemStatusValues)
export type OrderItemStatus = z.infer<typeof orderItemStatusSchema>

export const orderActorTypeSchema = z.enum(['GUEST', 'OWNER', 'EMPLOYEE', 'KITCHEN'])
export type OrderActorType = z.infer<typeof orderActorTypeSchema>

const orderNoteSchema = z.string().trim().max(200, 'Ghi chú tối đa 200 ký tự').nullable().optional()

export const createOrderItemBodySchema = z
  .object({
    menuItemId: z.string().uuid('Món không hợp lệ'),
    quantity: z
      .number()
      .int('Số lượng phải là số nguyên')
      .min(1, 'Số lượng tối thiểu là 1')
      .max(99, 'Số lượng tối đa là 99'),
    note: orderNoteSchema,
    optionIds: z
      .array(z.string().uuid('Tuỳ chọn không hợp lệ'))
      .max(20, 'Tối đa 20 tuỳ chọn cho một món')
      .refine((ids) => new Set(ids).size === ids.length, 'Tuỳ chọn không được trùng')
      .optional(),
  })
  .strict()

export type CreateOrderItemBodyType = z.infer<typeof createOrderItemBodySchema>

export const createOrderBatchBodySchema = z
  .object({
    idempotencyKey: z.string().uuid('Mã chống gửi trùng không hợp lệ'),
    items: z
      .array(createOrderItemBodySchema)
      .min(1, 'Cần chọn ít nhất 1 món')
      .max(50, 'Tối đa 50 dòng món mỗi lần gửi'),
  })
  .strict()

export type CreateOrderBatchBodyType = z.infer<typeof createOrderBatchBodySchema>

export const orderItemOptionSchema = z.object({
  id: z.string().uuid(),
  optionId: z.string().uuid(),
  optionNameSnapshot: z.string(),
  sortOrder: z.number().int(),
})

export type OrderItemOptionType = z.infer<typeof orderItemOptionSchema>

export const orderItemStatusHistorySchema = z.object({
  id: z.string().uuid(),
  fromStatus: orderItemStatusSchema.nullable(),
  toStatus: orderItemStatusSchema,
  actorType: orderActorTypeSchema,
  actorName: z.string().nullable(),
  occurredAt: z.iso.datetime(),
  note: z.string().nullable(),
})

export type OrderItemStatusHistoryType = z.infer<typeof orderItemStatusHistorySchema>

export const orderItemSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  batchId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  nameSnapshot: z.string(),
  unitPriceVnd: z.number().int(),
  quantity: z.number().int(),
  note: z.string().nullable(),
  optionSetKey: z.string(),
  status: orderItemStatusSchema,
  prepMinutes: z.number().int(),
  dueAt: z.iso.datetime(),
  isRushed: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  options: z.array(orderItemOptionSchema),
  statusHistory: z.array(orderItemStatusHistorySchema),
})

export type OrderItemType = z.infer<typeof orderItemSchema>

export const orderSessionContextSchema = z.object({
  id: z.string().uuid(),
  tableId: z.string().uuid(),
  tableName: z.string(),
  guestDisplayName: z.string().nullable(),
  openedAt: z.iso.datetime(),
  status: z.enum(['OPEN', 'CLOSED']),
})

export type OrderSessionContextType = z.infer<typeof orderSessionContextSchema>

export const orderBatchSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  createdAt: z.iso.datetime(),
  createdByMembershipId: z.string().uuid().nullable(),
  createdByName: z.string().nullable(),
  orderItems: z.array(orderItemSchema),
})

export type OrderBatchType = z.infer<typeof orderBatchSchema>

export const guestOrdersResSchema = z.object({
  sessionId: z.string().uuid(),
  batches: z.array(orderBatchSchema),
})

export type GuestOrdersResType = z.infer<typeof guestOrdersResSchema>

export const staffOrderBatchSchema = orderBatchSchema.extend({
  session: orderSessionContextSchema,
})

export type StaffOrderBatchType = z.infer<typeof staffOrderBatchSchema>

export const staffOrdersQuerySchema = z
  .object({
    view: z.enum(['active', 'history']).default('active'),
    sessionId: z.string().uuid().optional(),
    tableId: z.string().uuid().optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
  })
  .strict()

export type StaffOrdersQueryType = z.infer<typeof staffOrdersQuerySchema>

export const staffOrdersResSchema = z.object({
  batches: z.array(staffOrderBatchSchema),
})

export type StaffOrdersResType = z.infer<typeof staffOrdersResSchema>

export const kitchenQueueItemSchema = orderItemSchema.extend({
  session: orderSessionContextSchema,
})

export type KitchenQueueItemType = z.infer<typeof kitchenQueueItemSchema>

export const kitchenQueueResSchema = z.object({
  active: z.array(kitchenQueueItemSchema),
  ready: z.array(kitchenQueueItemSchema),
  recentlyDone: z.array(kitchenQueueItemSchema),
})

export type KitchenQueueResType = z.infer<typeof kitchenQueueResSchema>

export const kitchenStatsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completedCount: z.number().int().nonnegative(),
  onTimeCount: z.number().int().nonnegative(),
  averagePrepMinutes: z.number().nonnegative().nullable(),
  onTimeRatePct: z.number().min(0).max(100).nullable(),
})

export type KitchenStatsType = z.infer<typeof kitchenStatsSchema>

export const staffUpdateOrderItemStatusBodySchema = z
  .object({
    status: z.enum(['SERVED', 'CANCELLED']),
    note: orderNoteSchema,
  })
  .strict()

export type StaffUpdateOrderItemStatusBodyType = z.infer<typeof staffUpdateOrderItemStatusBodySchema>

export const kitchenUpdateOrderItemStatusBodySchema = z
  .object({
    status: z.enum(['ACCEPTED', 'PREPARING', 'READY', 'REJECTED']),
    note: orderNoteSchema,
  })
  .strict()

export type KitchenUpdateOrderItemStatusBodyType = z.infer<typeof kitchenUpdateOrderItemStatusBodySchema>
