import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'

export const MenuCategoryNotFoundException = new NotFoundException('Error.MenuCategoryNotFound')
export const MenuCategoryNotEmptyException = new ConflictException('Error.MenuCategoryNotEmpty')
export const MenuItemNotFoundException = new NotFoundException('Error.MenuItemNotFound')
export const MenuOptionNotFoundException = new NotFoundException('Error.MenuOptionNotFound')
export const MenuOptionInUseException = new ConflictException('Error.MenuOptionInUse')
export const MenuItemVisibilityForbiddenException = new ForbiddenException('Error.MenuItemVisibilityForbidden')
export const MenuItemStatusConflictException = new ConflictException('Error.MenuItemStatusConflict')
