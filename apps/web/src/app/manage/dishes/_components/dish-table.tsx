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
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { dishStatusOptions } from '@/constants/options'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useMenuCategoriesQuery, useMenuItemsQuery } from '@/queries/use-menu'
import type { MenuItemType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { FoldersIcon } from '@phosphor-icons/react/dist/csr/Folders'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useCallback, useMemo, useState } from 'react'

const DISH_TABLE_URL_SYNC = {
  filters: {
    status: dishStatusOptions.map((option) => option.value),
  },
}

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
        <WarningCircleIcon />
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
            <ArrowsClockwiseIcon data-icon="inline-start" />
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
        urlSync={DISH_TABLE_URL_SYNC}
        loading={isLoading}
        loadingFallback={<DishSkeleton />}
        emptyState={({ isFiltered, clearFilters }) => (
          <Empty className="border-0 py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">{isFiltered ? <MagnifyingGlassIcon /> : <ForkKnifeIcon />}</EmptyMedia>
              <EmptyTitle>{isFiltered ? 'Không có món phù hợp' : 'Chưa có món nào'}</EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? 'Thử đổi trạng thái hoặc từ khóa tìm kiếm.'
                  : categories.length === 0
                    ? 'Tạo danh mục trước, sau đó thêm món vào thực đơn.'
                    : 'Thêm món đầu tiên để khách có thể gọi món bằng mã QR.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {isFiltered ? (
                <Button type="button" variant="outline" className="h-11" onClick={clearFilters}>
                  <XIcon data-icon="inline-start" />
                  Xóa bộ lọc
                </Button>
              ) : categories.length === 0 ? (
                <Button type="button" className="h-11" onClick={() => setCategoryManagerOpen(true)}>
                  <FoldersIcon data-icon="inline-start" />
                  Tạo danh mục
                </Button>
              ) : (
                <Button type="button" className="h-11" onClick={() => setNewDishOpen(true)}>
                  <PlusIcon data-icon="inline-start" />
                  Thêm món
                </Button>
              )}
            </EmptyContent>
          </Empty>
        )}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const allColumns = table.getAllColumns()
          const hasStatusColumn = allColumns.find((column) => column.id === 'status')

          return (
            <div className="mb-3 flex flex-col gap-3 py-1 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                  <MagnifyingGlassIcon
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
                    <XIcon />
                  </Button>
                )}
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <Button
                  variant="outline"
                  className="h-11 flex-1 gap-1.5 sm:flex-none"
                  onClick={() => setCategoryManagerOpen(true)}
                >
                  <FoldersIcon className="size-4" />
                  Danh mục
                </Button>
                <Button className="h-11 flex-1 gap-1.5 sm:flex-none" onClick={() => setNewDishOpen(true)}>
                  <PlusIcon className="size-4" />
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
