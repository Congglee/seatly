import { Injectable } from '@nestjs/common'
import { isConstraintError, isPrismaErrorCode } from '../../shared/helpers'
import { StaffRole, type StaffRoleType } from '../../shared/constants/role.constant'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import { AuditService } from '../audit/audit.service'
import { LimitsService } from '../limits/limits.service'
import {
  MenuCategoryNotEmptyException,
  MenuCategoryNotFoundException,
  MenuItemNotFoundException,
  MenuItemStatusConflictException,
  MenuItemVisibilityForbiddenException,
  MenuOptionInUseException,
  MenuOptionNotFoundException,
} from './menu.error'
import type {
  CreateMenuCategoryBodyType,
  CreateMenuItemBodyType,
  CreateMenuOptionBodyType,
  MenuItemListQueryType,
  MenuItemStatus,
  UpdateMenuCategoryBodyType,
  UpdateMenuItemBodyType,
  UpdateMenuItemStatusBodyType,
  UpdateMenuOptionBodyType,
} from './menu.model'
import { MenuRepository } from './menu.repo'

type CategoryRecord = NonNullable<Awaited<ReturnType<MenuRepository['findCategoryById']>>>
type ItemRecord = NonNullable<Awaited<ReturnType<MenuRepository['findItemById']>>>
type OptionRecord = NonNullable<Awaited<ReturnType<MenuRepository['findOptionByIdInTransaction']>>>

const normalizeNullableText = (value: string | null | undefined) => {
  if (value === null || value === undefined) {
    return null
  }

  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

const toItemAuditValues = (item: ItemRecord) => ({
  name: item.name,
  categoryId: item.categoryId,
  categoryName: item.category.name,
  description: item.description,
  imageUrl: item.imageUrl,
  priceVnd: item.priceVnd,
  prepMinutes: item.prepMinutes,
  status: item.status,
})

const toOptionAuditValues = (option: OptionRecord) => ({
  menuItemId: option.menuItemId,
  name: option.name,
  isActive: option.isActive,
  sortOrder: option.sortOrder,
})

const hasAuditValueChange = (oldValues: Record<string, unknown>, newValues: Record<string, unknown>) =>
  JSON.stringify(oldValues) !== JSON.stringify(newValues)

@Injectable()
export class MenuService {
  constructor(
    private readonly menuRepository: MenuRepository,
    private readonly limitsService: LimitsService,
    private readonly auditService: AuditService,
  ) {}

  async listCategories(restaurantId: string) {
    const categories = await this.menuRepository.findCategoriesByRestaurant(restaurantId)
    return { categories: categories.map((category) => this.toCategory(category)) }
  }

  async createCategory(restaurantId: string, body: CreateMenuCategoryBodyType) {
    const category = await this.menuRepository.createCategory({
      restaurantId,
      name: body.name.trim(),
    })
    return this.toCategory(category)
  }

  async updateCategory(restaurantId: string, id: string, body: UpdateMenuCategoryBodyType) {
    const category = await this.menuRepository.updateCategory(restaurantId, id, { name: body.name.trim() })

    if (!category) {
      throw MenuCategoryNotFoundException
    }

    return this.toCategory(category)
  }

  async deleteCategory(restaurantId: string, id: string) {
    const category = await this.menuRepository.findCategoryById(restaurantId, id)

    if (!category) {
      throw MenuCategoryNotFoundException
    }

    const itemCount = await this.menuRepository.countItemsInCategory(restaurantId, id)

    if (itemCount > 0) {
      throw MenuCategoryNotEmptyException
    }

    try {
      await this.menuRepository.deleteCategory(restaurantId, id)
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003') || isConstraintError(error, 'menu_items_category_id_fkey')) {
        throw MenuCategoryNotEmptyException
      }

      throw error
    }

    return { message: 'Category deleted' }
  }

  async listItems(restaurantId: string, query: MenuItemListQueryType) {
    const items = await this.menuRepository.findItemsByRestaurant(restaurantId, {
      categoryId: query.categoryId,
      status: query.status,
      search: query.search?.trim() || undefined,
    })
    return { items: items.map((item) => this.toItem(item)) }
  }

  async getItem(restaurantId: string, id: string) {
    const item = await this.menuRepository.findItemById(restaurantId, id)

    if (!item) {
      throw MenuItemNotFoundException
    }

    return this.toItem(item)
  }

  async createItem(user: AccessTokenPayload, body: CreateMenuItemBodyType) {
    const nextStatus = body.status ?? 'ACTIVE'

    if (nextStatus === 'HIDDEN' && user.role !== StaffRole.OWNER) {
      throw MenuItemVisibilityForbiddenException
    }

    return this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
      const category = await this.menuRepository.findCategoryByIdInTransaction(tx, user.restaurantId, body.categoryId)

      if (!category) {
        throw MenuCategoryNotFoundException
      }

      if (nextStatus !== 'HIDDEN') {
        await this.limitsService.assertCanActivateMenuItem(tx, user.restaurantId)
      }

      const item = await this.menuRepository.createItemInTransaction(tx, {
        restaurantId: user.restaurantId,
        categoryId: body.categoryId,
        name: body.name.trim(),
        description: normalizeNullableText(body.description),
        imageUrl: normalizeNullableText(body.imageUrl),
        priceVnd: body.priceVnd,
        prepMinutes: body.prepMinutes,
        status: nextStatus,
      })

      await this.auditService.record(tx, {
        restaurantId: user.restaurantId,
        actorMembershipId: user.membershipId,
        actorRole: user.role,
        entityType: 'MENU_ITEM',
        entityId: item.id,
        action: 'CREATE',
        newValues: toItemAuditValues(item),
      })

      return this.toItem(item)
    })
  }

  async updateItem(user: AccessTokenPayload, id: string, body: UpdateMenuItemBodyType) {
    return this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
      const existingItem = await this.menuRepository.findItemByIdInTransaction(tx, user.restaurantId, id)

      if (!existingItem) {
        throw MenuItemNotFoundException
      }

      if (body.categoryId !== undefined && body.categoryId !== existingItem.categoryId) {
        const category = await this.menuRepository.findCategoryByIdInTransaction(tx, user.restaurantId, body.categoryId)

        if (!category) {
          throw MenuCategoryNotFoundException
        }
      }

      if (body.status !== undefined) {
        this.assertStatusChangeAllowed(existingItem.status, body.status, user.role)
      }

      const data: {
        categoryId?: string
        name?: string
        description?: string | null
        imageUrl?: string | null
        priceVnd?: number
        prepMinutes?: number
        status?: MenuItemStatus
      } = {}

      if (body.categoryId !== undefined) data.categoryId = body.categoryId

      if (body.name !== undefined) data.name = body.name.trim()

      if (body.description !== undefined) data.description = normalizeNullableText(body.description)

      if (body.imageUrl !== undefined) data.imageUrl = normalizeNullableText(body.imageUrl)

      if (body.priceVnd !== undefined) data.priceVnd = body.priceVnd

      if (body.prepMinutes !== undefined) data.prepMinutes = body.prepMinutes

      if (body.status !== undefined) data.status = body.status

      if (Object.keys(data).length === 0) {
        return this.toItem(existingItem)
      }

      if (body.status !== undefined && existingItem.status === 'HIDDEN' && body.status !== 'HIDDEN') {
        await this.limitsService.assertCanActivateMenuItem(tx, user.restaurantId)
      }

      const expectedStatus =
        body.status !== undefined && user.role !== StaffRole.OWNER ? existingItem.status : undefined
      const item = await this.menuRepository.updateItemInTransaction(tx, user.restaurantId, id, data, expectedStatus)

      if (!item) {
        const currentItem = await this.menuRepository.findItemByIdInTransaction(tx, user.restaurantId, id)

        if (!currentItem) {
          throw MenuItemNotFoundException
        }

        throw MenuItemStatusConflictException
      }

      const oldValues = toItemAuditValues(existingItem)
      const newValues = toItemAuditValues(item)

      if (hasAuditValueChange(oldValues, newValues)) {
        const onlyStatusChanged = Object.keys(data).length === 1 && data.status !== undefined

        await this.auditService.record(tx, {
          restaurantId: user.restaurantId,
          actorMembershipId: user.membershipId,
          actorRole: user.role,
          entityType: 'MENU_ITEM',
          entityId: id,
          action: onlyStatusChanged ? 'STATUS_CHANGE' : 'UPDATE',
          oldValues,
          newValues,
        })
      }

      return this.toItem(item)
    })
  }

  async updateItemStatus(user: AccessTokenPayload, id: string, body: UpdateMenuItemStatusBodyType) {
    return this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
      const existingItem = await this.menuRepository.findItemByIdInTransaction(tx, user.restaurantId, id)

      if (!existingItem) {
        throw MenuItemNotFoundException
      }

      this.assertStatusChangeAllowed(existingItem.status, body.status, user.role)

      if (existingItem.status === body.status) {
        return this.toItem(existingItem)
      }

      if (existingItem.status === 'HIDDEN' && body.status !== 'HIDDEN') {
        await this.limitsService.assertCanActivateMenuItem(tx, user.restaurantId)
      }

      const expectedStatus = user.role === StaffRole.OWNER ? undefined : existingItem.status
      const item = await this.menuRepository.updateItemInTransaction(
        tx,
        user.restaurantId,
        id,
        { status: body.status },
        expectedStatus,
      )

      if (!item) {
        const currentItem = await this.menuRepository.findItemByIdInTransaction(tx, user.restaurantId, id)

        if (!currentItem) {
          throw MenuItemNotFoundException
        }

        throw MenuItemStatusConflictException
      }

      await this.auditService.record(tx, {
        restaurantId: user.restaurantId,
        actorMembershipId: user.membershipId,
        actorRole: user.role,
        entityType: 'MENU_ITEM',
        entityId: id,
        action: 'STATUS_CHANGE',
        oldValues: toItemAuditValues(existingItem),
        newValues: toItemAuditValues(item),
      })

      return this.toItem(item)
    })
  }

  async listOptions(restaurantId: string, menuItemId: string) {
    const item = await this.menuRepository.findItemById(restaurantId, menuItemId)

    if (!item) {
      throw MenuItemNotFoundException
    }

    const options = await this.menuRepository.findOptionsByItem(restaurantId, menuItemId)
    return { options: options.map((option) => this.toOption(option)) }
  }

  async createOption(user: AccessTokenPayload, menuItemId: string, body: CreateMenuOptionBodyType) {
    return this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
      const item = await this.menuRepository.findItemByIdInTransaction(tx, user.restaurantId, menuItemId)

      if (!item) {
        throw MenuItemNotFoundException
      }

      let sortOrder = body.sortOrder

      if (sortOrder === undefined) {
        const latest = await this.menuRepository.findMaxOptionSortOrderInTransaction(tx, menuItemId)
        sortOrder = latest._max.sortOrder === null ? 0 : latest._max.sortOrder + 1
      }

      const option = await this.menuRepository.createOptionInTransaction(tx, {
        restaurantId: user.restaurantId,
        menuItemId,
        name: body.name.trim(),
        isActive: body.isActive ?? true,
        sortOrder,
      })

      await this.auditService.record(tx, {
        restaurantId: user.restaurantId,
        actorMembershipId: user.membershipId,
        actorRole: user.role,
        entityType: 'MENU_OPTION',
        entityId: option.id,
        action: 'CREATE',
        newValues: toOptionAuditValues(option),
      })

      return this.toOption(option)
    })
  }

  async updateOption(user: AccessTokenPayload, id: string, body: UpdateMenuOptionBodyType) {
    return this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
      const existingOption = await this.menuRepository.findOptionByIdInTransaction(tx, user.restaurantId, id)

      if (!existingOption) {
        throw MenuOptionNotFoundException
      }

      const data: { name?: string; isActive?: boolean; sortOrder?: number } = {}

      if (body.name !== undefined) data.name = body.name.trim()

      if (body.isActive !== undefined) data.isActive = body.isActive

      if (body.sortOrder !== undefined) data.sortOrder = body.sortOrder

      if (Object.keys(data).length === 0) {
        return this.toOption(existingOption)
      }

      const option = await this.menuRepository.updateOptionInTransaction(tx, user.restaurantId, id, data)

      if (!option) {
        throw MenuOptionNotFoundException
      }

      const oldValues = toOptionAuditValues(existingOption)
      const newValues = toOptionAuditValues(option)

      if (hasAuditValueChange(oldValues, newValues)) {
        const onlyActiveStatusChanged = Object.keys(data).length === 1 && data.isActive !== undefined

        await this.auditService.record(tx, {
          restaurantId: user.restaurantId,
          actorMembershipId: user.membershipId,
          actorRole: user.role,
          entityType: 'MENU_OPTION',
          entityId: id,
          action: onlyActiveStatusChanged ? 'STATUS_CHANGE' : 'UPDATE',
          oldValues,
          newValues,
        })
      }

      return this.toOption(option)
    })
  }

  async deleteOption(user: AccessTokenPayload, id: string) {
    try {
      return await this.limitsService.withRestaurantLock(user.restaurantId, async (tx) => {
        const existingOption = await this.menuRepository.findOptionByIdInTransaction(tx, user.restaurantId, id)

        if (!existingOption) {
          throw MenuOptionNotFoundException
        }

        const usageCount = await this.menuRepository.countOptionUsageInTransaction(tx, id)

        if (usageCount > 0) {
          throw MenuOptionInUseException
        }

        const deleted = await this.menuRepository.deleteOptionInTransaction(tx, user.restaurantId, id)

        if (!deleted) {
          throw MenuOptionNotFoundException
        }

        await this.auditService.record(tx, {
          restaurantId: user.restaurantId,
          actorMembershipId: user.membershipId,
          actorRole: user.role,
          entityType: 'MENU_OPTION',
          entityId: id,
          action: 'UPDATE',
          oldValues: toOptionAuditValues(existingOption),
          newValues: null,
        })

        return { message: 'Option deleted' }
      })
    } catch (error) {
      if (isPrismaErrorCode(error, 'P2003') || isConstraintError(error, 'order_item_options_option_id_fkey')) {
        throw MenuOptionInUseException
      }

      throw error
    }
  }

  async getGuestMenu(restaurantId: string) {
    const categories = await this.menuRepository.findGuestMenu(restaurantId)

    return {
      categories: categories
        .filter((category) => category.menuItems.length > 0)
        .map((category) => ({
          id: category.id,
          name: category.name,
          items: category.menuItems.map((item) => ({
            id: item.id,
            categoryId: item.categoryId,
            name: item.name,
            description: item.description,
            imageUrl: item.imageUrl,
            priceVnd: item.priceVnd,
            prepMinutes: item.prepMinutes,
            status: item.status === 'SOLD_OUT' ? 'SOLD_OUT' : 'ACTIVE',
            isOrderable: item.status === 'ACTIVE',
            options: item.menuOptions.map((option) => ({
              id: option.id,
              name: option.name,
              sortOrder: option.sortOrder,
            })),
          })),
        })),
    }
  }

  private assertStatusChangeAllowed(currentStatus: MenuItemStatus, nextStatus: MenuItemStatus, role: StaffRoleType) {
    if (currentStatus === nextStatus) {
      return
    }

    if (role !== StaffRole.OWNER && (currentStatus === 'HIDDEN' || nextStatus === 'HIDDEN')) {
      throw MenuItemVisibilityForbiddenException
    }
  }

  private toCategory(record: CategoryRecord) {
    return {
      id: record.id,
      name: record.name,
      itemCount: record._count.menuItems,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }

  private toOption(record: OptionRecord) {
    return {
      id: record.id,
      menuItemId: record.menuItemId,
      name: record.name,
      isActive: record.isActive,
      sortOrder: record.sortOrder,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }

  private toItem(record: ItemRecord) {
    return {
      id: record.id,
      categoryId: record.categoryId,
      categoryName: record.category.name,
      name: record.name,
      description: record.description,
      imageUrl: record.imageUrl,
      priceVnd: record.priceVnd,
      prepMinutes: record.prepMinutes,
      status: record.status,
      options: record.menuOptions.map((option) => this.toOption(option)),
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    }
  }
}
