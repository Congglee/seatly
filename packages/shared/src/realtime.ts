import { z } from 'zod'
import { orderItemStatusSchema } from './orders'
import { serviceRequestStatusSchema, serviceRequestTypeSchema } from './service-requests'

export const orderRealtimeEvents = {
  batchCreated: 'order.batch.created',
  itemStatusChanged: 'order.item.status_changed',
} as const

export const serviceRequestRealtimeEvents = {
  created: 'service_request.created',
  updated: 'service_request.updated',
} as const

export const orderBatchCreatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  batchId: z.string().uuid(),
  createdAt: z.iso.datetime(),
})

export type OrderBatchCreatedEventType = z.infer<typeof orderBatchCreatedEventSchema>

export const orderItemStatusChangedEventSchema = z.object({
  sessionId: z.string().uuid(),
  batchId: z.string().uuid(),
  itemId: z.string().uuid(),
  fromStatus: orderItemStatusSchema,
  toStatus: orderItemStatusSchema,
  updatedAt: z.iso.datetime(),
})

export type OrderItemStatusChangedEventType = z.infer<typeof orderItemStatusChangedEventSchema>

export const serviceRequestCreatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  requestId: z.string().uuid(),
  type: serviceRequestTypeSchema,
  createdAt: z.iso.datetime(),
})

export type ServiceRequestCreatedEventType = z.infer<typeof serviceRequestCreatedEventSchema>

export const serviceRequestUpdatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  requestId: z.string().uuid(),
  type: serviceRequestTypeSchema,
  fromStatus: serviceRequestStatusSchema,
  toStatus: serviceRequestStatusSchema,
  updatedAt: z.iso.datetime(),
})

export type ServiceRequestUpdatedEventType = z.infer<typeof serviceRequestUpdatedEventSchema>

export const realtimeTokenResSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
})

export type RealtimeTokenResType = z.infer<typeof realtimeTokenResSchema>
