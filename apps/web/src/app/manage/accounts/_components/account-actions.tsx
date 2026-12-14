import { useConfirm } from '@/hooks/use-confirm'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { mockCurrentAccount } from '@/constants/mock-data'
import type { MockAccountType } from '@/schemas/account.schema'
import { Edit, MoreHorizontal, Trash } from 'lucide-react'
import { toast } from 'sonner'

interface AccountActionsProps {
  account: MockAccountType
  onEdit: (account: MockAccountType) => void
  onDelete: (account: MockAccountType) => void
}

export default function AccountActions({ account, onEdit, onDelete }: AccountActionsProps) {
  const [ConfirmDialog, confirm] = useConfirm(
    'Bạn có chắc muốn xóa tài khoản này?',
    'Hành động này sẽ thu hồi các phiên đăng nhập đang hoạt động của tài khoản.',
    'destructive',
  )

  const isCurrentAccount = mockCurrentAccount.id === account.id

  const handleEditAccountSheetOpen = () => {
    if (isCurrentAccount) {
      toast.info('Hãy dùng mục Hồ sơ của tôi để cập nhật tài khoản của bạn.')
      return
    }

    onEdit(account)
  }

  const handleDeleteAccount = async () => {
    if (isCurrentAccount) {
      toast.info('Bạn không thể xóa tài khoản của chính mình tại đây.')
      return
    }

    const ok = await confirm()

    if (ok) {
      onDelete(account)
      toast.success('Xóa tài khoản thành công')
    }
  }

  return (
    <>
      <ConfirmDialog />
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
          <DropdownMenuItem
            onClick={handleDeleteAccount}
            className="cursor-pointer p-[10px] font-medium text-destructive focus:text-destructive/80"
          >
            <Trash className="mr-2 size-4 stroke-2" />
            Xóa tài khoản
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
