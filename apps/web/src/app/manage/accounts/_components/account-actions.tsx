import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { mockCurrentAccount } from '@/constants/mock-data'
import type { MockAccountType } from '@/schemas/account.schema'
import { Edit, MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'

interface AccountActionsProps {
  account: MockAccountType
  onEdit: (account: MockAccountType) => void
}

export default function AccountActions({ account, onEdit }: AccountActionsProps) {
  const isCurrentAccount = mockCurrentAccount.id === account.id

  const handleEditAccountSheetOpen = () => {
    if (isCurrentAccount) {
      toast.info('Hãy dùng mục Hồ sơ của tôi để cập nhật tài khoản của bạn.')
      return
    }

    onEdit(account)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-8 p-0">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleEditAccountSheetOpen} className="cursor-pointer p-[10px] font-medium">
          <Edit className="mr-2 size-4 stroke-2" />
          Chỉnh sửa tài khoản
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
