import type {
  CreateMenuCategoryBodyType,
  CreateMenuItemBodyType,
  CreateMenuOptionBodyType,
  MenuCategoriesResType,
  MenuCategoryType,
  MenuItemsResType,
  MenuItemType,
  MenuOptionsResType,
  MenuOptionType,
  UpdateMenuCategoryBodyType,
  UpdateMenuItemBodyType,
  UpdateMenuOptionBodyType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const menuApi = {
  listCategories: () => http.get<MenuCategoriesResType>('/api/menu/categories'),
  createCategory: (body: CreateMenuCategoryBodyType) => http.post<MenuCategoryType>('/api/menu/categories', body),
  updateCategory: (id: string, body: UpdateMenuCategoryBodyType) =>
    http.patch<MenuCategoryType>(`/api/menu/categories/${id}`, body),
  deleteCategory: (id: string) => http.delete<{ message: string }>(`/api/menu/categories/${id}`),
  listItems: () => http.get<MenuItemsResType>('/api/menu/items'),
  createItem: (body: CreateMenuItemBodyType) => http.post<MenuItemType>('/api/menu/items', body),
  updateItem: (id: string, body: UpdateMenuItemBodyType) => http.patch<MenuItemType>(`/api/menu/items/${id}`, body),
  updateItemStatus: (id: string, status: MenuItemType['status']) =>
    http.patch<MenuItemType>(`/api/menu/items/${id}/status`, { status }),
  listOptions: (itemId: string) => http.get<MenuOptionsResType>(`/api/menu/items/${itemId}/options`),
  createOption: (itemId: string, body: CreateMenuOptionBodyType) =>
    http.post<MenuOptionType>(`/api/menu/items/${itemId}/options`, body),
  updateOption: (id: string, body: UpdateMenuOptionBodyType) =>
    http.patch<MenuOptionType>(`/api/menu/options/${id}`, body),
  deleteOption: (id: string) => http.delete<{ message: string }>(`/api/menu/options/${id}`),
}

export default menuApi
