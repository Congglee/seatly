import AccountActions from '@/app/manage/accounts/_components/account-actions'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StaffRole } from '@/constants/auth'
import { cn } from '@/lib/utils'
import { formatDateTimeToLocaleString } from '@/lib/utils/date'
import { getInitials } from '@/lib/utils/text'
import type { StaffAccountRoleType, StaffAccountType } from '@seatly/shared'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowsDownUpIcon } from '@phosphor-icons/react/dist/csr/ArrowsDownUp'
import { ChefHatIcon } from '@phosphor-icons/react/dist/csr/ChefHat'
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck'
import { UserGearIcon } from '@phosphor-icons/react/dist/csr/UserGear'

const roleConfig: Record<
  StaffAccountRoleType,
  {
    label: string
    icon: typeof ShieldCheckIcon
    className: string
  }
> = {
  [StaffRole.OWNER]: {
    label: 'Chủ quán',
    icon: ShieldCheckIcon,
    className:
      'border-sky-500/25 bg-sky-500/15 text-sky-700 hover:bg-sky-500/20 dark:border-sky-400/20 dark:text-sky-400',
  },
  [StaffRole.EMPLOYEE]: {
    label: 'Nhân viên',
    icon: UserGearIcon,
    className:
      'border-amber-500/25 bg-amber-500/15 text-amber-700 hover:bg-amber-500/20 dark:border-amber-400/20 dark:text-amber-400',
  },
  [StaffRole.KITCHEN]: {
    label: 'Bếp',
    icon: ChefHatIcon,
    className:
      'border-violet-500/25 bg-violet-500/15 text-violet-700 hover:bg-violet-500/20 dark:border-violet-400/20 dark:text-violet-400',
  },
}

export interface AccountColumnHandlers {
  currentMembershipId: string
  pendingAccountId: string | null
  onEdit: (account: StaffAccountType) => void
  onToggleStatus: (account: StaffAccountType) => void
}

export const createAccountColumns = ({
  currentMembershipId,
  pendingAccountId,
  onEdit,
  onToggleStatus,
}: AccountColumnHandlers): ColumnDef<StaffAccountType>[] => [
  {
    accessorKey: 'displayName',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Tài khoản
        <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <div className="flex items-center gap-3">
        <Avatar className="size-10 border border-border/60">
          {row.original.avatarUrl ? <AvatarImage src={row.original.avatarUrl} alt={row.original.displayName} /> : null}
          <AvatarFallback>{getInitials(row.original.displayName)}</AvatarFallback>
        </Avatar>
        <div className="space-y-0.5">
          <p className="font-medium leading-none">{row.original.displayName}</p>
          <p className="text-xs text-muted-foreground">ID: {row.original.id.slice(0, 8)}</p>
        </div>
      </div>
    ),
    filterFn: (row, _id, value) => {
      const keyword = String(value ?? '').toLowerCase()
      const target = `${row.original.displayName} ${row.original.email} ${row.original.id}`.toLowerCase()
      return target.includes(keyword)
    },
  },
  {
    accessorKey: 'email',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Email
        <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.email}</span>,
  },
  {
    accessorKey: 'role',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Vai trò
        <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => {
      const config = roleConfig[row.original.role]
      const Icon = config.icon

      return (
        <Badge variant="outline" className={cn('gap-1.5 px-2 py-0.5 font-medium transition-colors', config.className)}>
          <Icon className="size-3.5" aria-hidden="true" />
          {config.label}
        </Badge>
      )
    },
    filterFn: (row, id, value) => {
      const filterValues = Array.isArray(value) ? value.map(String) : []
      return filterValues.includes(String(row.getValue(id)))
    },
  },
  {
    accessorKey: 'status',
    header: 'Trạng thái',
    cell: ({ row }) =>
      row.original.status === 'ACTIVE' ? (
        <Badge variant="success" className="px-2 py-0.5 font-medium">
          Đang hoạt động
        </Badge>
      ) : (
        <Badge variant="neutral" className="px-2 py-0.5 font-medium">
          Tạm ngưng
        </Badge>
      ),
    filterFn: (row, id, value) => {
      const filterValues = Array.isArray(value) ? value.map(String) : []
      return filterValues.includes(String(row.getValue(id)))
    },
  },
  {
    accessorKey: 'createdAt',
    header: ({ column }) => (
      <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Ngày tạo
        <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
      </Button>
    ),
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{formatDateTimeToLocaleString(row.original.createdAt)}</span>
    ),
  },
  {
    id: 'actions',
    cell: ({ row }) => (
      <AccountActions
        account={row.original}
        isSelf={row.original.id === currentMembershipId}
        isPending={pendingAccountId === row.original.id}
        onEdit={onEdit}
        onToggleStatus={onToggleStatus}
      />
    ),
  },
]
