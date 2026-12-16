import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { MockTableType } from '@/schemas/table.schema'
import { Edit, MoreHorizontal } from 'lucide-react'

interface TableActionsProps {
  table: MockTableType
  onEdit: (table: MockTableType) => void
}

export default function TableActions({ table, onEdit }: TableActionsProps) {
  return (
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
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
