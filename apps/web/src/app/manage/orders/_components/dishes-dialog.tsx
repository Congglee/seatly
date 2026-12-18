import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { PAGE_SIZE } from '@/constants/pagination'
import { MockDishStatus } from '@/constants/type'
import { mockDishes } from '@/constants/mock-data'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import { getDishStatus } from '@/lib/utils/restaurant-status'
import { simpleMatchText } from '@/lib/utils/text'
import type { MockDishStatusType, MockDishType } from '@/schemas/dish.schema'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowUpDown } from 'lucide-react'
import Image from 'next/image'
import { useState } from 'react'

type DishItem = MockDishType

const dishStatusConfig: Record<MockDishStatusType, string> = {
  [MockDishStatus.Available]: 'bg-emerald-500/15 text-emerald-700 border-emerald-500/25 dark:text-emerald-400',
  [MockDishStatus.Unavailable]: 'bg-amber-500/15 text-amber-700 border-amber-500/25 dark:text-amber-400',
  [MockDishStatus.Hidden]: 'bg-zinc-500/10 text-zinc-600 border-zinc-500/20 dark:text-zinc-400',
}

interface DishesDialogProps {
  onDishChoose: (dish: DishItem) => void
  onResetDish?: () => void
  canReset?: boolean
}

export const columns: ColumnDef<DishItem>[] = [
  {
    accessorKey: 'image',
    header: 'Ảnh',
    cell: ({ row }) => (
      <div className="h-12 w-12 overflow-hidden rounded-md border border-border/60 bg-muted">
        <Image
          src={row.original.image}
          alt={row.original.name}
          width={48}
          height={48}
          className="h-12 w-12 object-cover"
        />
      </div>
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'name',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Tên món
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <div className="space-y-0.5">
        <p className="font-medium leading-snug">{row.original.name}</p>
        <p className="text-xs text-muted-foreground">ID: {row.original.id}</p>
      </div>
    ),
    filterFn: (row, _columnId, filterValue) => {
      if (filterValue === undefined) return true
      return simpleMatchText(String(row.original.name), String(filterValue))
    },
  },
  {
    accessorKey: 'price',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Giá
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.getValue('price') as number)}</span>,
  },
  {
    accessorKey: 'status',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Trạng thái
        <ArrowUpDown className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const status = row.getValue('status') as MockDishStatusType

      return (
        <Badge
          variant="outline"
          className={cn('gap-1.5 px-2 py-0.5 font-medium transition-colors', dishStatusConfig[status])}
        >
          {getDishStatus(status)}
        </Badge>
      )
    },
  },
]

export default function DishesDialog({ onDishChoose, onResetDish, canReset = false }: DishesDialogProps) {
  const [open, setOpen] = useState(false)

  const handleDishSelect = (dish: DishItem) => {
    onDishChoose(dish)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <div className="flex items-center gap-2">
        <DialogTrigger asChild>
          <Button variant="outline">Đổi món</Button>
        </DialogTrigger>
        <Button type="button" variant="ghost" onClick={onResetDish} disabled={!canReset}>
          Đặt lại
        </Button>
      </div>
      <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Chọn món</DialogTitle>
        </DialogHeader>
        <DataTable
          columns={columns}
          tableData={mockDishes}
          pageSize={PAGE_SIZE}
          emptyMessage="Không tìm thấy món phù hợp."
          onRenderToolbar={(table) => (
            <div className="flex items-center py-4">
              <Input
                placeholder="Lọc theo tên món"
                value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                className="h-9 w-40 lg:w-64"
              />
            </div>
          )}
          onGetRowProps={(row) => ({
            onClick: () => handleDishSelect(row.original),
            className: 'cursor-pointer',
          })}
          onRenderFooter={(table) => (
            <div className="flex items-center justify-end space-x-2 py-4">
              <div className="flex-1 py-4 text-xs text-muted-foreground">
                Hiển thị <strong>{table.getPaginationRowModel().rows.length}</strong> trên{' '}
                <strong>{table.getFilteredRowModel().rows.length}</strong> kết quả
              </div>
              {table.getPageCount() > 1 && (
                <div>
                  <AutoPagination
                    page={table.getState().pagination.pageIndex + 1}
                    pageSize={table.getPageCount()}
                    onClick={(pageNumber) =>
                      table.setPagination({
                        pageIndex: pageNumber - 1,
                        pageSize: PAGE_SIZE,
                      })
                    }
                  />
                </div>
              )}
            </div>
          )}
        />
      </DialogContent>
    </Dialog>
  )
}
