import { z } from 'zod'

export * from './accounts'
export * from './audit'
export * from './auth'
export * from './cashier-shifts'
export * from './checkout'
export * from './limits'
export * from './menu'
export * from './orders'
export * from './realtime'
export * from './reconciliation'
export * from './reports'
export * from './service-requests'
export * from './sessions'
export * from './tables'
export * from './uploads'

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  timestamp: z.iso.datetime(),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>
