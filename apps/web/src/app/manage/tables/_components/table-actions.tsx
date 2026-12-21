import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { StaffTableType } from '@seatly/shared'
import { Edit, MoreHorizontal } from 'lucide-react'

interface TableActionsProps {
  table: StaffTableType
  onEdit: (table: StaffTableType) => void
}

export default function TableActions({ table, onEdit }: TableActionsProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={`Thao tác với ${table.name}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={() => onEdit(table)} className="cursor-pointer p-[10px] font-medium">
          <Edit className="mr-2 size-4 stroke-2" />
          Chỉnh sửa bàn
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
