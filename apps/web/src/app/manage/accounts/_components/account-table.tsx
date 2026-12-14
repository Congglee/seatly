import AccountRoleFilter from '@/app/manage/accounts/_components/account-role-filter'
import AccountSkeleton from '@/app/manage/accounts/_components/account-skeleton'
import { createAccountColumns } from '@/app/manage/accounts/_components/columns'
import EditAccount from '@/app/manage/accounts/_components/edit-account'
import NewAccount from '@/app/manage/accounts/_components/new-account'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { mockAccounts } from '@/constants/mock-data'
import type { MockAccountType } from '@/schemas/account.schema'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

export default function AccountTable() {
  const [accounts, setAccounts] = useState<MockAccountType[]>(mockAccounts)
  const [newAccountOpen, setNewAccountOpen] = useState(false)
  const [editingAccount, setEditingAccount] = useState<MockAccountType | null>(null)

  const handleEdit = useCallback((account: MockAccountType) => {
    setEditingAccount(account)
  }, [])

  const handleDelete = useCallback((account: MockAccountType) => {
    setAccounts((current) => current.filter((item) => item.id !== account.id))
  }, [])

  const columns = useMemo(
    () => createAccountColumns({ onEdit: handleEdit, onDelete: handleDelete }),
    [handleEdit, handleDelete],
  )

  const handleCreated = (account: MockAccountType) => {
    setAccounts((current) => [account, ...current])
  }

  const handleUpdated = (account: MockAccountType) => {
    setAccounts((current) => current.map((item) => (item.id === account.id ? account : item)))
  }

  return (
    <>
      <DataTable
        columns={columns}
        tableData={accounts}
        pageSize={DEFAULT_LIMIT}
        loadingFallback={<AccountSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const hasRoleColumn = table.getAllColumns().find((column) => column.id === 'role')

          return (
            <div className="my-2 flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo tên, email hoặc ID"
                  value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                  className="h-9 w-44 lg:w-72"
                />
                {hasRoleColumn && <AccountRoleFilter column={table.getColumn('role')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <Button size="sm" className="h-9 gap-1" onClick={() => setNewAccountOpen(true)}>
                <Plus className="size-4" />
                Thêm tài khoản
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
      <NewAccount open={newAccountOpen} onOpenChange={setNewAccountOpen} onCreated={handleCreated} />
      <EditAccount
        account={editingAccount}
        open={editingAccount !== null}
        onOpenChange={(open) => {
          if (!open) setEditingAccount(null)
        }}
        onUpdated={handleUpdated}
      />
    </>
  )
}
