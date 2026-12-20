import { z } from 'zod'

export const auditEntityTypeValues = [
  'RESTAURANT_SETTINGS',
  'RESTAURANT_PAYMENT_ACCOUNT',
  'MEMBERSHIP',
  'DINING_TABLE',
  'MENU_CATEGORY',
  'MENU_ITEM',
  'MENU_OPTION',
] as const

export const auditEntityTypeSchema = z.enum(auditEntityTypeValues)

export type AuditEntityType = z.infer<typeof auditEntityTypeSchema>

export const auditActionValues = ['CREATE', 'UPDATE', 'STATUS_CHANGE', 'ROTATE_QR'] as const

export const auditActionSchema = z.enum(auditActionValues)

export type AuditAction = z.infer<typeof auditActionSchema>

export const auditLogListQuerySchema = z
  .object({
    entityType: auditEntityTypeSchema.optional(),
    entityId: z.string().uuid('ID đối tượng không hợp lệ').optional(),
    limit: z.coerce
      .number()
      .int('Giới hạn phải là số nguyên')
      .min(1, 'Giới hạn tối thiểu là 1')
      .max(100, 'Giới hạn tối đa là 100')
      .default(50),
  })
  .strict()

export type AuditLogListQueryType = z.infer<typeof auditLogListQuerySchema>

export const auditLogSchema = z.object({
  id: z.string().uuid(),
  actorName: z.string(),
  actorRole: z.enum(['OWNER', 'EMPLOYEE', 'KITCHEN']),
  entityType: auditEntityTypeSchema,
  entityId: z.string().uuid(),
  action: auditActionSchema,
  oldValues: z.record(z.string(), z.unknown()).nullable(),
  newValues: z.record(z.string(), z.unknown()).nullable(),
  occurredAt: z.iso.datetime(),
})

export type AuditLogType = z.infer<typeof auditLogSchema>

export const auditLogListResSchema = z.object({
  logs: z.array(auditLogSchema),
})

export type AuditLogListResType = z.infer<typeof auditLogListResSchema>
