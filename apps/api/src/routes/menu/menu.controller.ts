import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { StaffRole } from '../../shared/constants/role.constant'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { Roles } from '../../shared/decorators/roles.decorator'
import { MessageResDTO } from '../../shared/dtos/response.dto'
import {
  CreateMenuCategoryBodyDTO,
  CreateMenuItemBodyDTO,
  CreateMenuOptionBodyDTO,
  MenuCategoriesResDTO,
  MenuCategoryResDTO,
  MenuItemListQueryDTO,
  MenuItemResDTO,
  MenuItemsResDTO,
  MenuOptionResDTO,
  MenuOptionsResDTO,
  UpdateMenuCategoryBodyDTO,
  UpdateMenuItemBodyDTO,
  UpdateMenuItemStatusBodyDTO,
  UpdateMenuOptionBodyDTO,
} from './menu.dto'
import { MenuService } from './menu.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'

@Controller('menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('categories')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(MenuCategoriesResDTO)
  listCategories(@ActiveUser('restaurantId') restaurantId: string) {
    return this.menuService.listCategories(restaurantId)
  }

  @Post('categories')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuCategoryResDTO)
  createCategory(@ActiveUser('restaurantId') restaurantId: string, @Body() body: CreateMenuCategoryBodyDTO) {
    return this.menuService.createCategory(restaurantId, body)
  }

  @Patch('categories/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuCategoryResDTO)
  updateCategory(
    @ActiveUser('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @Body() body: UpdateMenuCategoryBodyDTO,
  ) {
    return this.menuService.updateCategory(restaurantId, id, body)
  }

  @Delete('categories/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MessageResDTO)
  deleteCategory(@ActiveUser('restaurantId') restaurantId: string, @Param('id') id: string) {
    return this.menuService.deleteCategory(restaurantId, id)
  }

  @Get('items')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(MenuItemsResDTO)
  listItems(@ActiveUser('restaurantId') restaurantId: string, @Query() query: MenuItemListQueryDTO) {
    return this.menuService.listItems(restaurantId, query)
  }

  @Get('items/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(MenuItemResDTO)
  getItem(@ActiveUser('restaurantId') restaurantId: string, @Param('id') id: string) {
    return this.menuService.getItem(restaurantId, id)
  }

  @Post('items')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuItemResDTO)
  createItem(@ActiveUser() user: AccessTokenPayload, @Body() body: CreateMenuItemBodyDTO) {
    return this.menuService.createItem(user.restaurantId, body, user.role)
  }

  @Patch('items/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuItemResDTO)
  updateItem(@ActiveUser() user: AccessTokenPayload, @Param('id') id: string, @Body() body: UpdateMenuItemBodyDTO) {
    return this.menuService.updateItem(user.restaurantId, id, body, user.role)
  }

  @Patch('items/:id/status')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(MenuItemResDTO)
  updateItemStatus(
    @ActiveUser() user: AccessTokenPayload,
    @Param('id') id: string,
    @Body() body: UpdateMenuItemStatusBodyDTO,
  ) {
    return this.menuService.updateItemStatus(user.restaurantId, id, body, user.role)
  }

  @Get('items/:itemId/options')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE, StaffRole.KITCHEN)
  @ZodSerializerDto(MenuOptionsResDTO)
  listOptions(@ActiveUser('restaurantId') restaurantId: string, @Param('itemId') menuItemId: string) {
    return this.menuService.listOptions(restaurantId, menuItemId)
  }

  @Post('items/:itemId/options')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuOptionResDTO)
  createOption(
    @ActiveUser('restaurantId') restaurantId: string,
    @Param('itemId') menuItemId: string,
    @Body() body: CreateMenuOptionBodyDTO,
  ) {
    return this.menuService.createOption(restaurantId, menuItemId, body)
  }

  @Patch('options/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MenuOptionResDTO)
  updateOption(
    @ActiveUser('restaurantId') restaurantId: string,
    @Param('id') id: string,
    @Body() body: UpdateMenuOptionBodyDTO,
  ) {
    return this.menuService.updateOption(restaurantId, id, body)
  }

  @Delete('options/:id')
  @Roles(StaffRole.OWNER, StaffRole.EMPLOYEE)
  @ZodSerializerDto(MessageResDTO)
  deleteOption(@ActiveUser('restaurantId') restaurantId: string, @Param('id') id: string) {
    return this.menuService.deleteOption(restaurantId, id)
  }
}
