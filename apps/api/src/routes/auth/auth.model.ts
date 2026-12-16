import { z } from 'zod'

export const LoginBodySchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(100),
  })
  .strict()

export type LoginBodyType = z.infer<typeof LoginBodySchema>

export const LoginResSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  accessTokenExpiresAt: z.iso.datetime(),
  refreshTokenExpiresAt: z.iso.datetime(),
})

export type LoginResType = z.infer<typeof LoginResSchema>

export const RefreshTokenBodySchema = z.object({ refreshToken: z.string().min(1) }).strict()

export type RefreshTokenBodyType = z.infer<typeof RefreshTokenBodySchema>

export const RefreshTokenResSchema = LoginResSchema

export type RefreshTokenResType = z.infer<typeof RefreshTokenResSchema>

export const LogoutBodySchema = RefreshTokenBodySchema

export type LogoutBodyType = z.infer<typeof LogoutBodySchema>

export const MeResSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  membershipId: z.string().uuid(),
  restaurantId: z.string().uuid(),
  restaurantName: z.string(),
  role: z.enum(['OWNER', 'EMPLOYEE', 'KITCHEN']),
})

export type MeResType = z.infer<typeof MeResSchema>
