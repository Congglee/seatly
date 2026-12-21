import { z } from 'zod'
import { avatarUrlInputSchema, avatarUrlSchema, profileDisplayNameSchema } from './auth'

export const staffAccountRoleValues = ['OWNER', 'EMPLOYEE', 'KITCHEN'] as const

export const staffAccountRoleSchema = z.enum(staffAccountRoleValues)

export type StaffAccountRoleType = z.infer<typeof staffAccountRoleSchema>

export const membershipStatusValues = ['ACTIVE', 'INACTIVE'] as const

export const membershipStatusSchema = z.enum(membershipStatusValues)

export type MembershipStatusType = z.infer<typeof membershipStatusSchema>

const staffAccountEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Vui lòng nhập địa chỉ email')
  .email('Email không hợp lệ')
  .max(254, 'Email không được vượt quá 254 ký tự')

const staffAccountPasswordSchema = z
  .string()
  .min(6, 'Mật khẩu phải có ít nhất 6 ký tự')
  .max(100, 'Mật khẩu không được vượt quá 100 ký tự')

export const createStaffAccountBodySchema = z
  .object({
    displayName: profileDisplayNameSchema,
    email: staffAccountEmailSchema,
    password: staffAccountPasswordSchema,
    role: staffAccountRoleSchema,
    avatarUrl: avatarUrlInputSchema.optional(),
  })
  .strict()

export type CreateStaffAccountBodyType = z.infer<typeof createStaffAccountBodySchema>

export const updateStaffAccountBodySchema = z
  .object({
    displayName: profileDisplayNameSchema.optional(),
    email: staffAccountEmailSchema.optional(),
    password: staffAccountPasswordSchema.optional(),
    role: staffAccountRoleSchema.optional(),
    status: membershipStatusSchema.optional(),
    avatarUrl: avatarUrlInputSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  })

export type UpdateStaffAccountBodyType = z.infer<typeof updateStaffAccountBodySchema>

export const staffAccountSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  displayName: z.string(),
  email: z.string().email(),
  avatarUrl: avatarUrlSchema.nullable(),
  role: staffAccountRoleSchema,
  status: membershipStatusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type StaffAccountType = z.infer<typeof staffAccountSchema>

export const staffAccountsResSchema = z.object({
  accounts: z.array(staffAccountSchema),
})

export type StaffAccountsResType = z.infer<typeof staffAccountsResSchema>
