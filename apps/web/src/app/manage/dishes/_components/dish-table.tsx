'use client'

import CategoryManager from '@/app/manage/dishes/_components/category-manager'
import { createDishColumns } from '@/app/manage/dishes/_components/columns'
import DishSkeleton from '@/app/manage/dishes/_components/dish-skeleton'
import DishStatusFilter from '@/app/manage/dishes/_components/dish-status-filter'
import EditDish from '@/app/manage/dishes/_components/edit-dish'
import NewDish from '@/app/manage/dishes/_components/new-dish'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useMenuCategoriesQuery, useMenuItemsQuery } from '@/queries/use-menu'
import type { MenuItemType } from '@seatly/shared'
import { AlertCircle, FolderCog, Plus, RefreshCw, Search, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

export default function DishTable() {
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
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không thể tải danh sách món</AlertTitle>
        <AlertDescription>{errorMessage}</AlertDescription>
        <AlertAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 px-3"
            onClick={() => {
              void itemsQuery.refetch()
              void categoriesQuery.refetch()
            }}
          >
            <RefreshCw data-icon="inline-start" />
            Thử lại
          </Button>
        </AlertAction>
      </Alert>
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
            <div className="mb-3 flex flex-col gap-3 py-1 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    aria-label="Lọc theo tên món"
                    placeholder="Lọc theo tên món"
                    value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                    onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                    className="h-11 w-full pl-9"
                  />
                </div>
                {hasStatusColumn && <DishStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-11 px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <Button
                  variant="outline"
                  className="h-11 flex-1 gap-1.5 sm:flex-none"
                  onClick={() => setCategoryManagerOpen(true)}
                >
                  <FolderCog className="size-4" />
                  Danh mục
                </Button>
                <Button className="h-11 flex-1 gap-1.5 sm:flex-none" onClick={() => setNewDishOpen(true)}>
                  <Plus className="size-4" />
                  Thêm món
                </Button>
              </div>
            </div>
          )
        }}
        onRenderFooter={(table) => {
          const pageCount = table.getPageCount()
          return (
            <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Hiển thị <strong>{table.getPaginationRowModel().rows.length}</strong> trên{' '}
                <strong>{table.getFilteredRowModel().rows.length}</strong> kết quả
              </p>
              {pageCount > 1 ? (
                <div className="min-w-0">
                  <AutoPagination
                    page={table.getState().pagination.pageIndex + 1}
                    pageSize={pageCount}
                    onClick={(pageNumber) =>
                      table.setPagination({
                        pageIndex: pageNumber - 1,
                        pageSize: table.getState().pagination.pageSize,
                      })
                    }
                  />
                </div>
              ) : null}
            </div>
          )
        }}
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
