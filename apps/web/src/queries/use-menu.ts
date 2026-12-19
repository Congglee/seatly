import type {
  CreateMenuCategoryBodyType,
  CreateMenuItemBodyType,
  CreateMenuOptionBodyType,
  MenuItemType,
  UpdateMenuCategoryBodyType,
  UpdateMenuItemBodyType,
  UpdateMenuOptionBodyType,
} from '@seatly/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import menuApi from '@/apis/menu.api'
import { guardrailsQueryKeys } from '@/queries/use-guardrails'

const MENU_CATEGORIES_KEY = ['menu', 'categories'] as const
const MENU_ITEMS_KEY = ['menu', 'items'] as const

const useInvalidateMenu = () => {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: MENU_CATEGORIES_KEY }),
      queryClient.invalidateQueries({ queryKey: MENU_ITEMS_KEY }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.limits }),
      queryClient.invalidateQueries({ queryKey: guardrailsQueryKeys.auditRoot }),
    ])
}

export const useMenuCategoriesQuery = () => {
  return useQuery({
    queryKey: MENU_CATEGORIES_KEY,
    queryFn: async () => (await menuApi.listCategories()).categories,
  })
}

export const useMenuItemsQuery = () => {
  return useQuery({
    queryKey: MENU_ITEMS_KEY,
    queryFn: async () => (await menuApi.listItems()).items,
  })
}

export const useCreateMenuCategoryMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (body: CreateMenuCategoryBodyType) => menuApi.createCategory(body),
    onSuccess: invalidate,
  })
}

export const useUpdateMenuCategoryMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateMenuCategoryBodyType }) => menuApi.updateCategory(id, body),
    onSuccess: invalidate,
  })
}

export const useDeleteMenuCategoryMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (id: string) => menuApi.deleteCategory(id),
    onSuccess: invalidate,
  })
}

export const useCreateMenuItemMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (body: CreateMenuItemBodyType) => menuApi.createItem(body),
    onSuccess: invalidate,
  })
}

export const useUpdateMenuItemMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateMenuItemBodyType }) => menuApi.updateItem(id, body),
    onSuccess: invalidate,
  })
}

export const useUpdateMenuItemStatusMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: MenuItemType['status'] }) =>
      menuApi.updateItemStatus(id, status),
    onSuccess: invalidate,
  })
}

export const useCreateMenuOptionMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: ({ itemId, body }: { itemId: string; body: CreateMenuOptionBodyType }) =>
      menuApi.createOption(itemId, body),
    onSuccess: invalidate,
  })
}

export const useUpdateMenuOptionMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateMenuOptionBodyType }) => menuApi.updateOption(id, body),
    onSuccess: invalidate,
  })
}

export const useDeleteMenuOptionMutation = () => {
  const invalidate = useInvalidateMenu()
  return useMutation({
    mutationFn: (id: string) => menuApi.deleteOption(id),
    onSuccess: invalidate,
  })
}
