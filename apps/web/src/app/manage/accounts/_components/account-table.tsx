import AccountRoleFilter from '@/app/manage/accounts/_components/account-role-filter'
import AccountSkeleton from '@/app/manage/accounts/_components/account-skeleton'
import AccountStatusFilter from '@/app/manage/accounts/_components/account-status-filter'
import { createAccountColumns } from '@/app/manage/accounts/_components/columns'
import EditAccount from '@/app/manage/accounts/_components/edit-account'
import NewAccount from '@/app/manage/accounts/_components/new-account'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { useConfirm } from '@/hooks/use-confirm'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useStaffAccountsQuery, useUpdateStaffAccountMutation } from '@/queries/use-accounts'
import type { StaffAccountType } from '@seatly/shared'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'

export default function AccountTable() {
  const { profile } = useAuth()
  const accountsQuery = useStaffAccountsQuery()
  const updateMutation = useUpdateStaffAccountMutation()
  const [newAccountOpen, setNewAccountOpen] = useState(false)
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null)
  const [pendingAccountId, setPendingAccountId] = useState<string | null>(null)
  const [ConfirmationDialog, confirm] = useConfirm(
    'Ngưng tài khoản',
    'Tài khoản này sẽ không thể đăng nhập và sử dụng hệ thống cho đến khi được kích hoạt lại. Bạn có chắc không?',
    'destructive',
  )

  const accounts = useMemo(() => accountsQuery.data ?? [], [accountsQuery.data])
  const editingAccount = useMemo(
    () => (editingAccountId ? (accounts.find((account) => account.id === editingAccountId) ?? null) : null),
    [accounts, editingAccountId],
  )

  const handleEdit = useCallback((account: StaffAccountType) => {
    setEditingAccountId(account.id)
  }, [])

  const handleToggleStatus = useCallback(
    async (account: StaffAccountType) => {
      if (updateMutation.isPending) return

      const nextStatus = account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'

      if (nextStatus === 'INACTIVE') {
        const confirmed = await confirm()
        if (!confirmed) return
      }

      setPendingAccountId(account.id)

      try {
        await updateMutation.mutateAsync({
          id: account.id,
          body: { status: nextStatus },
        })
        toast.success(nextStatus === 'INACTIVE' ? 'Đã ngưng tài khoản' : 'Đã kích hoạt tài khoản')
      } catch (error) {
        toast.error(getApiErrorMessage(error))
      } finally {
        setPendingAccountId(null)
      }
    },
    [confirm, updateMutation],
  )

  const columns = useMemo(
    () =>
      createAccountColumns({
        currentMembershipId: profile.membershipId,
        pendingAccountId,
        onEdit: handleEdit,
        onToggleStatus: handleToggleStatus,
      }),
    [handleEdit, handleToggleStatus, pendingAccountId, profile.membershipId],
  )

  const errorMessage = accountsQuery.isError ? getApiErrorMessage(accountsQuery.error) : null

  if (errorMessage) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">{errorMessage}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => void accountsQuery.refetch()}>
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <>
      <DataTable
        columns={columns}
        tableData={accounts}
        pageSize={DEFAULT_LIMIT}
        loading={accountsQuery.isLoading}
        loadingFallback={<AccountSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const hasRoleColumn = table.getAllColumns().find((column) => column.id === 'role')
          const hasStatusColumn = table.getAllColumns().find((column) => column.id === 'status')

          return (
            <div className="my-2 flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo tên, email hoặc ID"
                  value={(table.getColumn('displayName')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('displayName')?.setFilterValue(event.target.value)}
                  className="h-9 w-44 lg:w-72"
                />
                {hasRoleColumn && <AccountRoleFilter column={table.getColumn('role')} />}
                {hasStatusColumn && <AccountStatusFilter column={table.getColumn('status')} />}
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
      <NewAccount open={newAccountOpen} onOpenChange={setNewAccountOpen} />
      <EditAccount
        account={editingAccount}
        open={editingAccount !== null}
        onOpenChange={(open) => {
          if (!open) setEditingAccountId(null)
        }}
      />
      <ConfirmationDialog />
    </>
  )
}
