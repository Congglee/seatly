import { z } from 'zod'
import { orderItemStatusSchema } from './orders'

export const orderRealtimeEvents = {
  batchCreated: 'order.batch.created',
  itemStatusChanged: 'order.item.status_changed',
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

export const realtimeTokenResSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
})

export type RealtimeTokenResType = z.infer<typeof realtimeTokenResSchema>
