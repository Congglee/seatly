import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { StaffAccountType } from '@seatly/shared'
import { Edit, MoreHorizontal, UserCheck, UserX } from 'lucide-react'

interface AccountActionsProps {
  account: StaffAccountType
  isSelf: boolean
  isPending: boolean
  onEdit: (account: StaffAccountType) => void
  onToggleStatus: (account: StaffAccountType) => void
}

export default function AccountActions({ account, isSelf, isPending, onEdit, onToggleStatus }: AccountActionsProps) {
  const isActive = account.status === 'ACTIVE'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={`Thao tác với tài khoản ${account.displayName}`}
          disabled={isPending}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onEdit(account)} className="cursor-pointer p-[10px] font-medium">
          <Edit className="mr-2 size-4 stroke-2" />
          Chỉnh sửa tài khoản
        </DropdownMenuItem>
        {!isSelf ? (
          <DropdownMenuItem
            onClick={() => onToggleStatus(account)}
            className={cn('cursor-pointer p-[10px] font-medium', isActive && 'text-destructive focus:text-destructive')}
          >
            {isActive ? <UserX className="mr-2 size-4 stroke-2" /> : <UserCheck className="mr-2 size-4 stroke-2" />}
            {isActive ? 'Ngưng hoạt động' : 'Kích hoạt lại'}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
