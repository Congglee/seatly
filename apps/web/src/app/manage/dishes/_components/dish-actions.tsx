import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useConfirm } from '@/hooks/use-confirm'
import type { MockDishType } from '@/schemas/dish.schema'
import { Edit, MoreHorizontal, Trash } from 'lucide-react'
import { toast } from 'sonner'

interface DishActionsProps {
  dish: MockDishType
  onEdit: (dish: MockDishType) => void
  onDelete: (dish: MockDishType) => void
}

export default function DishActions({ dish, onEdit, onDelete }: DishActionsProps) {
  const [ConfirmDialog, confirm] = useConfirm(
    'Bạn có chắc muốn xóa món này?',
    'Bạn sắp xóa món này khỏi thực đơn.',
    'destructive',
  )

  const handleDeleteDish = async () => {
    const ok = await confirm()

    if (ok) {
      onDelete(dish)
      toast.success('Đã xóa món khỏi thực đơn')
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
          <DropdownMenuItem onClick={() => onEdit(dish)} className="cursor-pointer p-[10px] font-medium">
            <Edit className="mr-2 size-4 stroke-2" />
            Chỉnh sửa món
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={handleDeleteDish}
            className="cursor-pointer p-[10px] font-medium text-destructive focus:text-destructive/80"
          >
            <Trash className="mr-2 size-4 stroke-2" />
            Xóa món
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
