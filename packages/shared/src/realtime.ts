import { z } from 'zod'
import { paymentMethodSchema, reconciliationStatusSchema, settlementStatusSchema } from './checkout'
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

export const sessionRealtimeEvents = {
  closed: 'session.closed',
  tableMoved: 'session.table_moved',
} as const

export const paymentRealtimeEvents = {
  confirmed: 'payment.confirmed',
} as const

export const paymentQrRealtimeEvents = {
  changed: 'payment.qr.changed',
} as const

export const paymentSettlementRealtimeEvents = {
  changed: 'payment.settlement.changed',
} as const

export const paymentReviewRealtimeEvents = {
  changed: 'payment.review.changed',
} as const

export const billTabRealtimeEvents = {
  created: 'bill_tab.created',
  updated: 'bill_tab.updated',
  closed: 'bill_tab.closed',
  itemsMoved: 'order.items_moved',
} as const

export const orderBatchCreatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  batchId: z.string().uuid(),
  createdAt: z.iso.datetime(),
})

export type OrderBatchCreatedEventType = z.infer<typeof orderBatchCreatedEventSchema>

export const orderItemStatusChangedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  batchId: z.string().uuid(),
  itemId: z.string().uuid(),
  fromStatus: orderItemStatusSchema,
  toStatus: orderItemStatusSchema,
  updatedAt: z.iso.datetime(),
})

export type OrderItemStatusChangedEventType = z.infer<typeof orderItemStatusChangedEventSchema>

export const orderItemsMovedEventSchema = z.object({
  sessionId: z.string().uuid(),
  sourceTabId: z.string().uuid(),
  targetTabId: z.string().uuid(),
  itemIds: z.array(z.string().uuid()),
  movedAt: z.iso.datetime(),
})

export type OrderItemsMovedEventType = z.infer<typeof orderItemsMovedEventSchema>

export const serviceRequestCreatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid().nullable(),
  requestId: z.string().uuid(),
  type: serviceRequestTypeSchema,
  createdAt: z.iso.datetime(),
})

export type ServiceRequestCreatedEventType = z.infer<typeof serviceRequestCreatedEventSchema>

export const serviceRequestUpdatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid().nullable(),
  requestId: z.string().uuid(),
  type: serviceRequestTypeSchema,
  fromStatus: serviceRequestStatusSchema,
  toStatus: serviceRequestStatusSchema,
  updatedAt: z.iso.datetime(),
})

export type ServiceRequestUpdatedEventType = z.infer<typeof serviceRequestUpdatedEventSchema>

export const billTabCreatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  number: z.number().int().positive(),
  label: z.string(),
  openedAt: z.iso.datetime(),
})

export type BillTabCreatedEventType = z.infer<typeof billTabCreatedEventSchema>

export const billTabUpdatedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  label: z.string(),
  updatedAt: z.iso.datetime(),
})

export type BillTabUpdatedEventType = z.infer<typeof billTabUpdatedEventSchema>

export const billTabClosedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  closeReason: z.enum(['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID']),
  closedAt: z.iso.datetime(),
})

export type BillTabClosedEventType = z.infer<typeof billTabClosedEventSchema>

export const sessionClosedEventSchema = z.object({
  sessionId: z.string().uuid(),
  closeReason: z.enum(['PAYMENT_CONFIRMED', 'ABANDONED_UNPAID']),
  closedAt: z.iso.datetime(),
})

export type SessionClosedEventType = z.infer<typeof sessionClosedEventSchema>

export const sessionTableMovedEventSchema = z.object({
  sessionId: z.string().uuid(),
  fromTableId: z.string().uuid(),
  fromTableName: z.string(),
  toTableId: z.string().uuid(),
  toTableName: z.string(),
  movedAt: z.iso.datetime(),
})

export type SessionTableMovedEventType = z.infer<typeof sessionTableMovedEventSchema>

export const paymentConfirmedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  paymentId: z.string().uuid(),
  method: paymentMethodSchema,
  amountDueVnd: z.number().int(),
  amountReceivedVnd: z.number().int(),
  reconciliation: reconciliationStatusSchema,
  confirmedAt: z.iso.datetime(),
})

export type PaymentConfirmedEventType = z.infer<typeof paymentConfirmedEventSchema>

export const paymentQrChangedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  qrId: z.string().uuid().nullable(),
  change: z.enum(['created', 'invalidated', 'reported']),
})

export type PaymentQrChangedEventType = z.infer<typeof paymentQrChangedEventSchema>

export const paymentSettlementChangedEventSchema = z.object({
  sessionId: z.string().uuid(),
  tabId: z.string().uuid(),
  settlementStatus: settlementStatusSchema,
  orderingPaused: z.boolean(),
  updatedAt: z.iso.datetime(),
})

export type PaymentSettlementChangedEventType = z.infer<typeof paymentSettlementChangedEventSchema>

export const paymentReviewChangedEventSchema = z.object({
  reviewId: z.string().uuid(),
})

export type PaymentReviewChangedEventType = z.infer<typeof paymentReviewChangedEventSchema>

export const realtimeTokenResSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
})

export type RealtimeTokenResType = z.infer<typeof realtimeTokenResSchema>
