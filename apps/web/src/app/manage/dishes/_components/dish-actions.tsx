'use client'

import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { StaffRole } from '@/constants/auth'
import { useAuth } from '@/providers/auth-provider'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useUpdateMenuItemStatusMutation } from '@/queries/use-menu'
import type { MenuItemStatus, MenuItemType } from '@seatly/shared'
import { Edit, Eye, EyeOff, MoreHorizontal, PackageX, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'

interface DishActionsProps {
  dish: MenuItemType
  onEdit: (dish: MenuItemType) => void
}

export default function DishActions({ dish, onEdit }: DishActionsProps) {
  const { profile } = useAuth()
  const updateStatusMutation = useUpdateMenuItemStatusMutation()
  const isOwner = profile.role === StaffRole.OWNER

  const handleStatusChange = async (status: MenuItemStatus, successMessage: string) => {
    try {
      await updateStatusMutation.mutateAsync({ id: dish.id, status })
      toast.success(successMessage)
    } catch (error) {
      toast.error(getApiErrorMessage(error))
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={`Thao tác với món ${dish.name}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => onEdit(dish)} className="cursor-pointer p-[10px] font-medium">
          <Edit className="mr-2 size-4 stroke-2" />
          Chỉnh sửa món
        </DropdownMenuItem>
        {dish.status === 'ACTIVE' && (
          <DropdownMenuItem
            disabled={updateStatusMutation.isPending}
            onClick={() => void handleStatusChange('SOLD_OUT', 'Đã đánh dấu tạm hết')}
            className="cursor-pointer p-[10px] font-medium"
          >
            <PackageX className="mr-2 size-4 stroke-2" />
            Đánh dấu tạm hết
          </DropdownMenuItem>
        )}
        {dish.status === 'SOLD_OUT' && (
          <DropdownMenuItem
            disabled={updateStatusMutation.isPending}
            onClick={() => void handleStatusChange('ACTIVE', 'Đã mở bán lại món')}
            className="cursor-pointer p-[10px] font-medium"
          >
            <RotateCcw className="mr-2 size-4 stroke-2" />
            Mở bán lại
          </DropdownMenuItem>
        )}
        {isOwner && dish.status !== 'HIDDEN' && (
          <DropdownMenuItem
            disabled={updateStatusMutation.isPending}
            onClick={() => void handleStatusChange('HIDDEN', 'Đã ẩn món')}
            className="cursor-pointer p-[10px] font-medium"
          >
            <EyeOff className="mr-2 size-4 stroke-2" />
            Ẩn món
          </DropdownMenuItem>
        )}
        {isOwner && dish.status === 'HIDDEN' && (
          <DropdownMenuItem
            disabled={updateStatusMutation.isPending}
            onClick={() => void handleStatusChange('ACTIVE', 'Đã hiện món')}
            className="cursor-pointer p-[10px] font-medium"
          >
            <Eye className="mr-2 size-4 stroke-2" />
            Hiện món
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
