import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { MockDishType } from '@/schemas/dish.schema'
import { Edit, MoreHorizontal } from 'lucide-react'

interface DishActionsProps {
  dish: MockDishType
  onEdit: (dish: MockDishType) => void
}

export default function DishActions({ dish, onEdit }: DishActionsProps) {
  return (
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
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
