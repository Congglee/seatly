import { z } from 'zod'
import { orderSessionContextSchema, orderTabContextSchema } from './orders'

export const serviceRequestTypeValues = ['CALL_STAFF', 'REQUEST_BILL'] as const

export const serviceRequestTypeSchema = z.enum(serviceRequestTypeValues)
export type ServiceRequestType = z.infer<typeof serviceRequestTypeSchema>

export const serviceRequestStatusValues = ['PENDING', 'ACKNOWLEDGED', 'DONE', 'CANCELLED'] as const

export const serviceRequestStatusSchema = z.enum(serviceRequestStatusValues)
export type ServiceRequestStatus = z.infer<typeof serviceRequestStatusSchema>

export const createServiceRequestBodySchema = z
  .object({
    type: serviceRequestTypeSchema,
  })
  .strict()

export type CreateServiceRequestBodyType = z.infer<typeof createServiceRequestBodySchema>

export const serviceRequestSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  tabId: z.string().uuid().nullable(),
  type: serviceRequestTypeSchema,
  status: serviceRequestStatusSchema,
  createdAt: z.iso.datetime(),
  acknowledgedAt: z.iso.datetime().nullable(),
  acknowledgedByName: z.string().nullable(),
  closedAt: z.iso.datetime().nullable(),
  closedByName: z.string().nullable(),
  updatedAt: z.iso.datetime(),
})

export type ServiceRequestEntityType = z.infer<typeof serviceRequestSchema>

export const guestServiceRequestsResSchema = z.object({
  sessionId: z.string().uuid(),
  requests: z.array(serviceRequestSchema),
})

export type GuestServiceRequestsResType = z.infer<typeof guestServiceRequestsResSchema>

export const guestTabServiceRequestsResSchema = guestServiceRequestsResSchema.extend({
  tabId: z.string().uuid(),
})

export type GuestTabServiceRequestsResType = z.infer<typeof guestTabServiceRequestsResSchema>

export const staffServiceRequestSchema = serviceRequestSchema.extend({
  session: orderSessionContextSchema,
  tab: orderTabContextSchema.nullable(),
})

export type StaffServiceRequestType = z.infer<typeof staffServiceRequestSchema>

export const staffServiceRequestsResSchema = z.object({
  requests: z.array(staffServiceRequestSchema),
})

export type StaffServiceRequestsResType = z.infer<typeof staffServiceRequestsResSchema>

export const staffUpdateServiceRequestStatusBodySchema = z
  .object({
    status: z.enum(['ACKNOWLEDGED', 'DONE', 'CANCELLED']),
  })
  .strict()

export type StaffUpdateServiceRequestStatusBodyType = z.infer<typeof staffUpdateServiceRequestStatusBodySchema>
