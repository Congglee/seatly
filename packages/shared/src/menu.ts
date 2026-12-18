import { z } from 'zod'

export const menuItemStatusValues = ['ACTIVE', 'SOLD_OUT', 'HIDDEN'] as const

export const menuItemStatusSchema = z.enum(menuItemStatusValues)

export type MenuItemStatus = z.infer<typeof menuItemStatusSchema>

export const createMenuCategoryBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên danh mục').max(80, 'Tên danh mục tối đa 80 ký tự'),
  })
  .strict()

export type CreateMenuCategoryBodyType = z.infer<typeof createMenuCategoryBodySchema>

export const updateMenuCategoryBodySchema = createMenuCategoryBodySchema

export type UpdateMenuCategoryBodyType = z.infer<typeof updateMenuCategoryBodySchema>

export const createMenuItemBodySchema = z
  .object({
    categoryId: z.string().uuid('Danh mục không hợp lệ'),
    name: z.string().trim().min(1, 'Vui lòng nhập tên món').max(120, 'Tên món tối đa 120 ký tự'),
    description: z.string().trim().max(2000, 'Mô tả tối đa 2000 ký tự').nullable().optional(),
    imageUrl: z
      .union([z.literal(''), z.string().trim().url('URL ảnh không hợp lệ').max(2048, 'URL ảnh tối đa 2048 ký tự')])
      .nullable()
      .optional(),
    priceVnd: z.number().int('Giá món phải là số nguyên').min(0, 'Giá món không được âm').max(100_000_000),
    prepMinutes: z
      .number()
      .int('Thời gian chuẩn bị phải là số nguyên')
      .min(1, 'Thời gian chuẩn bị phải lớn hơn 0')
      .max(240, 'Thời gian chuẩn bị tối đa 240 phút'),
    status: menuItemStatusSchema.optional(),
  })
  .strict()

export type CreateMenuItemBodyType = z.infer<typeof createMenuItemBodySchema>

export const updateMenuItemBodySchema = z
  .object({
    categoryId: z.string().uuid('Danh mục không hợp lệ').optional(),
    name: z.string().trim().min(1, 'Vui lòng nhập tên món').max(120, 'Tên món tối đa 120 ký tự').optional(),
    description: z.string().trim().max(2000, 'Mô tả tối đa 2000 ký tự').nullable().optional(),
    imageUrl: z
      .union([z.literal(''), z.string().trim().url('URL ảnh không hợp lệ').max(2048, 'URL ảnh tối đa 2048 ký tự')])
      .nullable()
      .optional(),
    priceVnd: z.number().int('Giá món phải là số nguyên').min(0, 'Giá món không được âm').max(100_000_000).optional(),
    prepMinutes: z
      .number()
      .int('Thời gian chuẩn bị phải là số nguyên')
      .min(1, 'Thời gian chuẩn bị phải lớn hơn 0')
      .max(240, 'Thời gian chuẩn bị tối đa 240 phút')
      .optional(),
    status: menuItemStatusSchema.optional(),
  })
  .strict()

export type UpdateMenuItemBodyType = z.infer<typeof updateMenuItemBodySchema>

export const updateMenuItemStatusBodySchema = z
  .object({
    status: menuItemStatusSchema,
  })
  .strict()

export type UpdateMenuItemStatusBodyType = z.infer<typeof updateMenuItemStatusBodySchema>

export const menuItemListQuerySchema = z
  .object({
    categoryId: z.string().uuid('Danh mục không hợp lệ').optional(),
    status: menuItemStatusSchema.optional(),
    search: z.string().trim().max(120, 'Từ khóa tối đa 120 ký tự').optional(),
  })
  .strict()

export type MenuItemListQueryType = z.infer<typeof menuItemListQuerySchema>

export const createMenuOptionBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên tuỳ chọn').max(80, 'Tên tuỳ chọn tối đa 80 ký tự'),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int('Thứ tự phải là số nguyên').min(0, 'Thứ tự không được âm').max(999).optional(),
  })
  .strict()

export type CreateMenuOptionBodyType = z.infer<typeof createMenuOptionBodySchema>

export const updateMenuOptionBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Vui lòng nhập tên tuỳ chọn').max(80, 'Tên tuỳ chọn tối đa 80 ký tự').optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int('Thứ tự phải là số nguyên').min(0, 'Thứ tự không được âm').max(999).optional(),
  })
  .strict()

export type UpdateMenuOptionBodyType = z.infer<typeof updateMenuOptionBodySchema>

export const menuOptionSchema = z.object({
  id: z.string().uuid(),
  menuItemId: z.string().uuid(),
  name: z.string(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type MenuOptionType = z.infer<typeof menuOptionSchema>

export const menuItemSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  categoryName: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  priceVnd: z.number().int(),
  prepMinutes: z.number().int(),
  status: menuItemStatusSchema,
  options: z.array(menuOptionSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type MenuItemType = z.infer<typeof menuItemSchema>

export const menuCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  itemCount: z.number().int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export type MenuCategoryType = z.infer<typeof menuCategorySchema>

export const menuCategoriesResSchema = z.object({
  categories: z.array(menuCategorySchema),
})

export type MenuCategoriesResType = z.infer<typeof menuCategoriesResSchema>

export const menuItemsResSchema = z.object({
  items: z.array(menuItemSchema),
})

export type MenuItemsResType = z.infer<typeof menuItemsResSchema>

export const menuOptionsResSchema = z.object({
  options: z.array(menuOptionSchema),
})

export type MenuOptionsResType = z.infer<typeof menuOptionsResSchema>

const guestMenuItemStatusSchema = z.enum(['ACTIVE', 'SOLD_OUT'])

export const guestMenuOptionSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  sortOrder: z.number().int(),
})

export type GuestMenuOptionType = z.infer<typeof guestMenuOptionSchema>

export const guestMenuItemSchema = z.object({
  id: z.string().uuid(),
  categoryId: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  priceVnd: z.number().int(),
  prepMinutes: z.number().int(),
  status: guestMenuItemStatusSchema,
  isOrderable: z.boolean(),
  options: z.array(guestMenuOptionSchema),
})

export type GuestMenuItemType = z.infer<typeof guestMenuItemSchema>

export const guestMenuCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  items: z.array(guestMenuItemSchema),
})

export type GuestMenuCategoryType = z.infer<typeof guestMenuCategorySchema>

export const guestMenuResSchema = z.object({
  categories: z.array(guestMenuCategorySchema),
})

export type GuestMenuResType = z.infer<typeof guestMenuResSchema>
