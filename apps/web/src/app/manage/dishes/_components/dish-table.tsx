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
import { mockDishes } from '@/constants/mock-data'
import type { MockDishType } from '@/schemas/dish.schema'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

export default function DishTable() {
  const [dishes, setDishes] = useState<MockDishType[]>(mockDishes)
  const [newDishOpen, setNewDishOpen] = useState(false)
  const [editingDish, setEditingDish] = useState<MockDishType | null>(null)
  const [editDishOpen, setEditDishOpen] = useState(false)

  const handleEditDish = useCallback((dish: MockDishType) => {
    setEditingDish(dish)
    setEditDishOpen(true)
  }, [])

  const handleDeleteDish = useCallback((dish: MockDishType) => {
    setDishes((current) => current.filter((item) => item.id !== dish.id))
  }, [])

  const handleCreateDish = useCallback((dish: MockDishType) => {
    setDishes((current) => [dish, ...current])
  }, [])

  const handleUpdateDish = useCallback((dish: MockDishType) => {
    setDishes((current) => current.map((item) => (item.id === dish.id ? dish : item)))
  }, [])

  const columns = useMemo(
    () => createDishColumns({ onEdit: handleEditDish, onDelete: handleDeleteDish }),
    [handleDeleteDish, handleEditDish],
  )

  return (
    <>
      <DataTable
        columns={columns}
        tableData={dishes}
        pageSize={DEFAULT_LIMIT}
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
              <Button size="sm" className="h-9 gap-1" onClick={() => setNewDishOpen(true)}>
                <Plus className="size-4" />
                Thêm món
              </Button>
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
      <NewDish open={newDishOpen} onOpenChange={setNewDishOpen} onCreate={handleCreateDish} />
      <EditDish open={editDishOpen} onOpenChange={setEditDishOpen} dish={editingDish} onUpdate={handleUpdateDish} />
    </>
  )
}
