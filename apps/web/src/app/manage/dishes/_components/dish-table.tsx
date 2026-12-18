'use client'

import CategoryManager from '@/app/manage/dishes/_components/category-manager'
import { createDishColumns } from '@/app/manage/dishes/_components/columns'
import DishSkeleton from '@/app/manage/dishes/_components/dish-skeleton'
import DishStatusFilter from '@/app/manage/dishes/_components/dish-status-filter'
import EditDish from '@/app/manage/dishes/_components/edit-dish'
import NewDish from '@/app/manage/dishes/_components/new-dish'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useMenuCategoriesQuery, useMenuItemsQuery } from '@/queries/use-menu'
import type { MenuItemType } from '@seatly/shared'
import { FolderCog, Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

const DishTable = () => {
  const { profile } = useAuth()
  const itemsQuery = useMenuItemsQuery()
  const categoriesQuery = useMenuCategoriesQuery()
  const [newDishOpen, setNewDishOpen] = useState(false)
  const [editingDishId, setEditingDishId] = useState<string | null>(null)
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false)

  const dishes = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])
  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data])
  const editingDish = useMemo(
    () => (editingDishId ? (dishes.find((dish) => dish.id === editingDishId) ?? null) : null),
    [dishes, editingDishId],
  )

  const handleEditDish = useCallback((dish: MenuItemType) => {
    setEditingDishId(dish.id)
  }, [])

  const columns = useMemo(() => createDishColumns({ onEdit: handleEditDish }), [handleEditDish])
  const isLoading = itemsQuery.isLoading || categoriesQuery.isLoading
  const errorMessage = itemsQuery.isError
    ? getApiErrorMessage(itemsQuery.error)
    : categoriesQuery.isError
      ? getApiErrorMessage(categoriesQuery.error)
      : null

  if (errorMessage) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">{errorMessage}</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => {
            void itemsQuery.refetch()
            void categoriesQuery.refetch()
          }}
        >
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <>
      <DataTable
        columns={columns}
        tableData={dishes}
        pageSize={DEFAULT_LIMIT}
        loading={isLoading}
        loadingFallback={<DishSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const allColumns = table.getAllColumns()
          const hasStatusColumn = allColumns.find((column) => column.id === 'status')

          return (
            <div className="my-2 flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo tên món"
                  value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                  className="h-9 w-40 lg:w-64"
                />
                {hasStatusColumn && <DishStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" className="h-9 gap-1" onClick={() => setCategoryManagerOpen(true)}>
                  <FolderCog className="size-4" />
                  Danh mục
                </Button>
                <Button size="sm" className="h-9 gap-1" onClick={() => setNewDishOpen(true)}>
                  <Plus className="size-4" />
                  Thêm món
                </Button>
              </div>
            </div>
          )
        }}
        onRenderFooter={(table) => (
          <div className="flex items-center justify-end space-x-2 py-4">
            <div className="flex-1 py-4 text-xs text-muted-foreground">
              Hiển thị <strong>{table.getPaginationRowModel().rows.length}</strong> trên{' '}
              <strong>{table.getFilteredRowModel().rows.length}</strong> kết quả
            </div>
            <div>
              <AutoPagination
                page={table.getState().pagination.pageIndex + 1}
                pageSize={Math.max(table.getPageCount(), 1)}
                onClick={(pageNumber) =>
                  table.setPagination({
                    pageIndex: pageNumber - 1,
                    pageSize: table.getState().pagination.pageSize,
                  })
                }
              />
            </div>
          </div>
        )}
      />
      <NewDish open={newDishOpen} onOpenChange={setNewDishOpen} categories={categories} role={profile.role} />
      <EditDish
        open={Boolean(editingDish)}
        onOpenChange={(open) => {
          if (!open) setEditingDishId(null)
        }}
        dish={editingDish}
        categories={categories}
        role={profile.role}
      />
      <CategoryManager open={categoryManagerOpen} onOpenChange={setCategoryManagerOpen} />
    </>
  )
}

export default DishTable
