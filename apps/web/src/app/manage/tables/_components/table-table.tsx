'use client'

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
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useTablesQuery } from '@/queries/use-tables'
import type { StaffTableType } from '@seatly/shared'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

const TableTable = () => {
  const { profile } = useAuth()
  const tablesQuery = useTablesQuery()
  const [newTableOpen, setNewTableOpen] = useState(false)
  const [editingTableId, setEditingTableId] = useState<string | null>(null)

  const tables = useMemo(
    () =>
      [...(tablesQuery.data ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name, 'vi', { numeric: true, sensitivity: 'base' }),
      ),
    [tablesQuery.data],
  )

  const editingTable = useMemo(
    () => (editingTableId ? (tables.find((table) => table.id === editingTableId) ?? null) : null),
    [editingTableId, tables],
  )

  const handleEditTable = useCallback((table: StaffTableType) => {
    setEditingTableId(table.id)
  }, [])

  const columns = useMemo(() => createTableColumns({ onEdit: handleEditTable }), [handleEditTable])
  const errorMessage = tablesQuery.isError ? getApiErrorMessage(tablesQuery.error) : null

  if (errorMessage) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">{errorMessage}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => void tablesQuery.refetch()}>
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <>
      <DataTable
        columns={columns}
        tableData={tables}
        pageSize={DEFAULT_LIMIT}
        loading={tablesQuery.isLoading}
        loadingFallback={<TableSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const allColumns = table.getAllColumns()
          const hasStatusColumn = allColumns.find((column) => column.id === 'status')

          return (
            <div className="my-2 flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo tên bàn"
                  value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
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
      <NewTable open={newTableOpen} onOpenChange={setNewTableOpen} role={profile.role} />
      <EditTable
        open={Boolean(editingTable)}
        onOpenChange={(open) => {
          if (!open) setEditingTableId(null)
        }}
        table={editingTable}
      />
    </>
  )
}

export default TableTable
