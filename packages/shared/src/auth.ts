import { z } from 'zod'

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
