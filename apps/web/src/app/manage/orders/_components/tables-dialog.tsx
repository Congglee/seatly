import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import TableStatusBadge from '@/components/table-status-badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { PAGE_SIZE } from '@/constants/pagination'
import { mockTables } from '@/constants/mock-data'
import { MockTableStatus } from '@/constants/type'
import { cn } from '@/lib/utils'
import { simpleMatchText } from '@/lib/utils/text'
import type { MockTableType } from '@/schemas/table.schema'
import type { ColumnDef } from '@tanstack/react-table'
import { useState } from 'react'

type TableItem = MockTableType

const columns: ColumnDef<TableItem>[] = [
  {
    accessorKey: 'number',
    header: 'Bàn',
    cell: ({ row }) => (
      <div className="space-y-0.5">
        <p className="font-medium leading-snug">Bàn {row.original.number}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{row.original.capacity} chỗ</span>
          {row.original.isOccupied && <span>Đang sử dụng</span>}
        </div>
      </div>
    ),
    filterFn: (row, _columnId, filterValue) => {
      if (filterValue === undefined) return true

      return simpleMatchText(String(row.original.number), String(filterValue))
    },
  },
  {
    accessorKey: 'capacity',
    header: 'Sức chứa',
    cell: ({ row }) => <span className="tabular-nums">{row.original.capacity}</span>,
  },
  {
    accessorKey: 'status',
    header: 'Trạng thái',
    cell: ({ row }) => {
      const status = row.original.status
      return <TableStatusBadge status={status} />
    },
  },
]

interface TablesDialogProps {
  onTableChoose: (table: TableItem) => void
}

export default function TablesDialog({ onTableChoose }: TablesDialogProps) {
  const [tablesDialogOpen, setTablesDialogOpen] = useState(false)

  const handleTableSelect = (table: TableItem) => {
    if ((table.status !== MockTableStatus.Available && table.status !== MockTableStatus.Reserved) || table.isOccupied) {
      return
    }

    onTableChoose(table)
    setTablesDialogOpen(false)
  }

  return (
    <Dialog open={tablesDialogOpen} onOpenChange={setTablesDialogOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          Chọn bàn
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle>Chọn bàn</DialogTitle>
        </DialogHeader>
        <DataTable
          columns={columns}
          tableData={mockTables}
          pageSize={PAGE_SIZE}
          emptyMessage="Không tìm thấy bàn phù hợp."
          onRenderToolbar={(table) => (
            <div className="flex items-center px-1 py-4">
              <Input
                placeholder="Lọc theo số bàn"
                value={(table.getColumn('number')?.getFilterValue() as string) ?? ''}
                onChange={(event) => table.getColumn('number')?.setFilterValue(event.target.value)}
                className="h-9 w-40 lg:w-56"
              />
            </div>
          )}
          onGetRowProps={(row) => {
            const isSelectable =
              (row.original.status === MockTableStatus.Available || row.original.status === MockTableStatus.Reserved) &&
              !row.original.isOccupied

            return {
              onClick: () => handleTableSelect(row.original),
              className: cn(isSelectable ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'),
            }
          }}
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
