import { z } from 'zod'

export const DEFAULT_RESTAURANT_LIMITS = {
  maxTables: 30,
  maxMenuItems: 60,
  maxStaff: 8,
} as const

export const restaurantLimitsSchema = z.object({
  maxTables: z.number().int().positive(),
  maxMenuItems: z.number().int().positive(),
  maxStaff: z.number().int().positive(),
  usedTables: z.number().int().nonnegative(),
  usedMenuItems: z.number().int().nonnegative(),
  usedStaff: z.number().int().nonnegative(),
})

export type RestaurantLimitsType = z.infer<typeof restaurantLimitsSchema>

export const restaurantLimitsResSchema = z.object({
  limits: restaurantLimitsSchema,
})

export type RestaurantLimitsResType = z.infer<typeof restaurantLimitsResSchema>
