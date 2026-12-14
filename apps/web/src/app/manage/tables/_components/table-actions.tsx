import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/hooks/use-confirm'
import type { MockTableType } from '@/schemas/table.schema'
import { Edit, MoreHorizontal, Trash } from 'lucide-react'
import { toast } from 'sonner'

interface TableActionsProps {
  table: MockTableType
  onEdit: (table: MockTableType) => void
  onDelete: (table: MockTableType) => void
}

export default function TableActions({ table, onEdit, onDelete }: TableActionsProps) {
  const [ConfirmDialog, confirm] = useConfirm(
    'Bạn có chắc muốn xóa bàn này?',
    'Bạn sắp xóa bàn này khỏi hệ thống.',
    'destructive',
  )

  const handleDeleteTable = async () => {
    const ok = await confirm()

    if (ok) {
      onDelete(table)
      toast.success('Đã xóa bàn khỏi hệ thống')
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
          <DropdownMenuItem onClick={() => onEdit(table)} className="cursor-pointer font-medium p-[10px]">
            <Edit className="size-4 mr-2 stroke-2" />
            Chỉnh sửa bàn
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleDeleteTable}
            className="cursor-pointer font-medium p-[10px] text-destructive focus:text-destructive/80"
          >
            <Trash className="size-4 mr-2 stroke-2" />
            Xóa bàn
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
