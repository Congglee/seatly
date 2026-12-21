'use client'

import { createTableColumns } from '@/app/manage/tables/_components/columns'
import EditTable from '@/app/manage/tables/_components/edit-table'
import NewTable from '@/app/manage/tables/_components/new-table'
import TableSkeleton from '@/app/manage/tables/_components/table-skeleton'
import TableStatusFilter from '@/app/manage/tables/_components/table-status-filter'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useTablesQuery } from '@/queries/use-tables'
import type { StaffTableType } from '@seatly/shared'
import { AlertCircle, Plus, RefreshCw, Search, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

export default function TableTable() {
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
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>Không thể tải danh sách bàn</AlertTitle>
        <AlertDescription>{errorMessage}</AlertDescription>
        <AlertAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 px-3"
            onClick={() => void tablesQuery.refetch()}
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
        tableData={tables}
        pageSize={DEFAULT_LIMIT}
        loading={tablesQuery.isLoading}
        loadingFallback={<TableSkeleton />}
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
                    aria-label="Lọc theo tên bàn"
                    placeholder="Lọc theo tên bàn"
                    value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                    onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                    className="h-11 w-full pl-9"
                  />
                </div>
                {hasStatusColumn && <TableStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-11 px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <Button className="h-11 w-full gap-1.5 sm:w-auto" onClick={() => setNewTableOpen(true)}>
                <Plus className="size-4" />
                Thêm bàn
              </Button>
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
