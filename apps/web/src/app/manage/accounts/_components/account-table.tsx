'use client'

import AccountRoleFilter from '@/app/manage/accounts/_components/account-role-filter'
import AccountSkeleton from '@/app/manage/accounts/_components/account-skeleton'
import AccountStatusFilter from '@/app/manage/accounts/_components/account-status-filter'
import { createAccountColumns } from '@/app/manage/accounts/_components/columns'
import EditAccount from '@/app/manage/accounts/_components/edit-account'
import NewAccount from '@/app/manage/accounts/_components/new-account'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { accountRoleOptions, accountStatusOptions } from '@/constants/options'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import { useConfirm } from '@/hooks/use-confirm'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useAuth } from '@/providers/auth-provider'
import { useStaffAccountsQuery, useUpdateStaffAccountMutation } from '@/queries/use-accounts'
import type { StaffAccountType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { UserGearIcon } from '@phosphor-icons/react/dist/csr/UserGear'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'

const ACCOUNT_TABLE_URL_SYNC = {
  filters: {
    role: accountRoleOptions.map((option) => option.value),
    status: accountStatusOptions.map((option) => option.value),
  },
}

export default function AccountTable() {
  const { profile } = useAuth()
  const accountsQuery = useStaffAccountsQuery()
  const updateMutation = useUpdateStaffAccountMutation()
  const [newAccountOpen, setNewAccountOpen] = useState(false)
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null)
  const [pendingAccountId, setPendingAccountId] = useState<string | null>(null)
  const [ConfirmationDialog, confirm] = useConfirm({
    title: 'Ngưng tài khoản',
    description: 'Tài khoản này sẽ không thể đăng nhập và sử dụng hệ thống cho đến khi được kích hoạt lại.',
    confirmLabel: 'Ngưng tài khoản',
    variant: 'destructive',
  })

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
        const confirmed = await confirm({
          title: `Ngưng tài khoản ${account.displayName}?`,
          description: `Tài khoản ${account.displayName} (${account.email}) sẽ không thể đăng nhập và sử dụng hệ thống cho đến khi được kích hoạt lại.`,
          confirmLabel: 'Ngưng tài khoản',
        })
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
      <Alert variant="destructive">
        <WarningCircleIcon />
        <AlertTitle>Không thể tải danh sách tài khoản</AlertTitle>
        <AlertDescription>{errorMessage}</AlertDescription>
        <AlertAction>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 px-3"
            onClick={() => void accountsQuery.refetch()}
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
        tableData={accounts}
        pageSize={DEFAULT_LIMIT}
        urlSync={ACCOUNT_TABLE_URL_SYNC}
        loading={accountsQuery.isLoading}
        loadingFallback={<AccountSkeleton />}
        emptyState={({ isFiltered, clearFilters }) => (
          <Empty className="border-0 py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">{isFiltered ? <MagnifyingGlassIcon /> : <UserGearIcon />}</EmptyMedia>
              <EmptyTitle>{isFiltered ? 'Không có tài khoản phù hợp' : 'Chưa có tài khoản nào'}</EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? 'Thử đổi vai trò, trạng thái hoặc từ khóa tìm kiếm.'
                  : 'Tạo tài khoản nhân viên để bắt đầu phân quyền sử dụng hệ thống.'}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {isFiltered ? (
                <Button type="button" variant="outline" className="h-11" onClick={clearFilters}>
                  <XIcon data-icon="inline-start" />
                  Xóa bộ lọc
                </Button>
              ) : (
                <Button type="button" className="h-11" onClick={() => setNewAccountOpen(true)}>
                  <PlusIcon data-icon="inline-start" />
                  Thêm tài khoản
                </Button>
              )}
            </EmptyContent>
          </Empty>
        )}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const hasRoleColumn = table.getAllColumns().find((column) => column.id === 'role')
          const hasStatusColumn = table.getAllColumns().find((column) => column.id === 'status')

          return (
            <div className="mb-3 flex flex-col gap-3 py-1 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                  <MagnifyingGlassIcon
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    aria-label="Lọc theo tên, email hoặc ID"
                    placeholder="Lọc theo tên, email hoặc ID"
                    value={(table.getColumn('displayName')?.getFilterValue() as string) ?? ''}
                    onChange={(event) => table.getColumn('displayName')?.setFilterValue(event.target.value)}
                    className="h-11 w-full pl-9"
                  />
                </div>
                {hasRoleColumn && <AccountRoleFilter column={table.getColumn('role')} />}
                {hasStatusColumn && <AccountStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-11 px-3">
                    Đặt lại
                    <XIcon />
                  </Button>
                )}
              </div>
              <Button className="h-11 w-full gap-1.5 sm:w-auto" onClick={() => setNewAccountOpen(true)}>
                <PlusIcon className="size-4" />
                Thêm tài khoản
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
