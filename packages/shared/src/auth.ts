import { z } from 'zod'

export const profileDisplayNameSchema = z
  .string()
  .trim()
  .min(2, 'Tên hiển thị phải có ít nhất 2 ký tự')
  .max(100, 'Tên hiển thị tối đa 100 ký tự')

export const avatarUrlSchema = z
  .string()
  .trim()
  .url('URL ảnh đại diện không hợp lệ')
  .max(2048, 'URL ảnh đại diện tối đa 2048 ký tự')
  .refine((value) => {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && (url.hostname.endsWith('.ufs.sh') || url.hostname.endsWith('.ufs.io'))
    } catch {
      return false
    }
  }, 'URL ảnh đại diện phải là liên kết UploadThing hợp lệ.')

export const avatarUrlInputSchema = z.union([z.literal(''), avatarUrlSchema]).nullable()

export const loginBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Vui lòng nhập địa chỉ email')
      .email('Email không hợp lệ')
      .max(254, 'Email không được vượt quá 254 ký tự'),
    password: z
      .string()
      .min(1, 'Vui lòng nhập mật khẩu')
      .min(6, 'Mật khẩu phải có ít nhất 6 ký tự')
      .max(100, 'Mật khẩu không được vượt quá 100 ký tự'),
  })
  .strict()

export type LoginBodyType = z.infer<typeof loginBodySchema>

export const loginResSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  accessTokenExpiresAt: z.iso.datetime(),
  refreshTokenExpiresAt: z.iso.datetime(),
})

export type LoginResType = z.infer<typeof loginResSchema>

export const refreshTokenBodySchema = z.object({ refreshToken: z.string().min(1) }).strict()

export type RefreshTokenBodyType = z.infer<typeof refreshTokenBodySchema>

export const refreshTokenResSchema = loginResSchema

export type RefreshTokenResType = z.infer<typeof refreshTokenResSchema>

export const logoutBodySchema = refreshTokenBodySchema

export type LogoutBodyType = z.infer<typeof logoutBodySchema>

export const meResSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string(),
  avatarUrl: avatarUrlSchema.nullable(),
  membershipId: z.string().uuid(),
  restaurantId: z.string().uuid(),
  restaurantName: z.string(),
  role: z.enum(['OWNER', 'EMPLOYEE', 'KITCHEN']),
})

export type MeResType = z.infer<typeof meResSchema>

export type AuthProfile = MeResType

export const updateMeBodySchema = z
  .object({
    displayName: profileDisplayNameSchema.optional(),
    avatarUrl: avatarUrlInputSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  })

export type UpdateMeBodyType = z.infer<typeof updateMeBodySchema>
