import { createZodDto } from 'nestjs-zod'
import {
  createMenuCategoryBodySchema,
  createMenuItemBodySchema,
  createMenuOptionBodySchema,
  menuCategoriesResSchema,
  menuCategorySchema,
  menuItemListQuerySchema,
  menuItemsResSchema,
  menuItemSchema,
  menuOptionsResSchema,
  menuOptionSchema,
  updateMenuCategoryBodySchema,
  updateMenuItemBodySchema,
  updateMenuItemStatusBodySchema,
  updateMenuOptionBodySchema,
  guestMenuResSchema,
} from './menu.model'

export class CreateMenuCategoryBodyDTO extends createZodDto(createMenuCategoryBodySchema) {}

export class UpdateMenuCategoryBodyDTO extends createZodDto(updateMenuCategoryBodySchema) {}

export class MenuCategoryResDTO extends createZodDto(menuCategorySchema) {}

export class MenuCategoriesResDTO extends createZodDto(menuCategoriesResSchema) {}

export class MenuItemListQueryDTO extends createZodDto(menuItemListQuerySchema) {}

export class CreateMenuItemBodyDTO extends createZodDto(createMenuItemBodySchema) {}

export class UpdateMenuItemBodyDTO extends createZodDto(updateMenuItemBodySchema) {}

export class UpdateMenuItemStatusBodyDTO extends createZodDto(updateMenuItemStatusBodySchema) {}

export class MenuItemResDTO extends createZodDto(menuItemSchema) {}

export class MenuItemsResDTO extends createZodDto(menuItemsResSchema) {}

export class CreateMenuOptionBodyDTO extends createZodDto(createMenuOptionBodySchema) {}

export class UpdateMenuOptionBodyDTO extends createZodDto(updateMenuOptionBodySchema) {}

export class MenuOptionResDTO extends createZodDto(menuOptionSchema) {}

export class MenuOptionsResDTO extends createZodDto(menuOptionsResSchema) {}

export class GuestMenuResDTO extends createZodDto(guestMenuResSchema) {}
