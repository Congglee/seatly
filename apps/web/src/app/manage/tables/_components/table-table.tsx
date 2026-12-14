import { createTableColumns } from '@/app/manage/tables/_components/columns'
import EditTable from '@/app/manage/tables/_components/edit-table'
import NewTable from '@/app/manage/tables/_components/new-table'
import TableSkeleton from '@/app/manage/tables/_components/table-skeleton'
import TableStatusFilter from '@/app/manage/tables/_components/table-status-filter'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { mockTables } from '@/constants/mock-data'
import type { MockTableType } from '@/schemas/table.schema'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

export default function TableTable() {
  const [tables, setTables] = useState<MockTableType[]>(mockTables)
  const [newTableOpen, setNewTableOpen] = useState(false)
  const [editingTable, setEditingTable] = useState<MockTableType | null>(null)
  const [editTableOpen, setEditTableOpen] = useState(false)

  const handleEditTable = useCallback((table: MockTableType) => {
    setEditingTable(table)
    setEditTableOpen(true)
  }, [])

  const handleDeleteTable = useCallback((table: MockTableType) => {
    setTables((current) => current.filter((item) => item.number !== table.number))
  }, [])

  const handleCreateTable = useCallback((table: MockTableType) => {
    setTables((current) => [table, ...current])
  }, [])

  const handleUpdateTable = useCallback((table: MockTableType) => {
    setTables((current) => current.map((item) => (item.number === table.number ? table : item)))
  }, [])

  const columns = useMemo(
    () => createTableColumns({ onEdit: handleEditTable, onDelete: handleDeleteTable }),
    [handleDeleteTable, handleEditTable],
  )

  return (
    <>
      <DataTable
        columns={columns}
        tableData={tables}
        pageSize={DEFAULT_LIMIT}
        loadingFallback={<TableSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const allColumns = table.getAllColumns()

          const hasStatusColumn = allColumns.find((column) => column.id === 'status')

          return (
            <div className="flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 my-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo số bàn"
                  value={(table.getColumn('number')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('number')?.setFilterValue(event.target.value)}
                  className="h-9 w-40 lg:w-64"
                />
                {hasStatusColumn && <TableStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <Button size="sm" className="h-9 gap-1" onClick={() => setNewTableOpen(true)}>
                <Plus className="size-4" />
                Thêm bàn
              </Button>
            </div>
          )
        }}
        onRenderFooter={(table) => (
          <div className="flex items-center justify-end space-x-2 py-4">
            <div className="text-xs text-muted-foreground py-4 flex-1">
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
      <NewTable open={newTableOpen} onOpenChange={setNewTableOpen} onCreate={handleCreateTable} />
      <EditTable
        open={editTableOpen}
        onOpenChange={setEditTableOpen}
        table={editingTable}
        onUpdate={handleUpdateTable}
      />
    </>
  )
}
