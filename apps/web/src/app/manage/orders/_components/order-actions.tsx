import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { MockOrderType } from '@/schemas/order.schema'
import { Edit, MoreHorizontal } from 'lucide-react'

interface OrderActionsProps {
  order: MockOrderType
  onEdit: (order: MockOrderType) => void
}

export default function OrderActions({ order, onEdit }: OrderActionsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="size-8 p-0">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onEdit(order)} className="cursor-pointer p-[10px] font-medium">
          <Edit className="mr-2 size-4 stroke-2" />
          Chỉnh sửa đơn
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
