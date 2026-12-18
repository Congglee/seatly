import DishActions from '@/app/manage/dishes/_components/dish-actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { MenuItemStatus, MenuItemType } from '@seatly/shared'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowUpDown, CircleCheck, CircleDot, CircleX, ImageOff, type LucideIcon } from 'lucide-react'

interface DishStatusConfig {
  label: string
  icon: LucideIcon
  className: string
}

const statusConfig: Record<MenuItemStatus, DishStatusConfig> = {
  ACTIVE: {
    label: 'Đang bán',
    icon: CircleCheck,
    className:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/25 hover:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-400/20',
  },
  SOLD_OUT: {
    label: 'Tạm hết',
    icon: CircleDot,
    className:
      'bg-amber-500/15 text-amber-700 border-amber-500/25 hover:bg-amber-500/20 dark:text-amber-400 dark:border-amber-400/20',
  },
  HIDDEN: {
    label: 'Đã ẩn',
    icon: CircleX,
    className:
      'bg-zinc-500/10 text-zinc-600 border-zinc-500/20 hover:bg-zinc-500/15 dark:text-zinc-400 dark:border-zinc-400/15',
  },
}

interface CreateDishColumnsOptions {
  onEdit: (dish: MenuItemType) => void
}

export const createDishColumns = ({ onEdit }: CreateDishColumnsOptions): ColumnDef<MenuItemType>[] => {
  return [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Chọn tất cả"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Chọn dòng"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'imageUrl',
      header: 'Ảnh',
      cell: ({ row }) => {
        const imageUrl = row.getValue('imageUrl') as string | null
        const dishName = row.getValue('name') as string

        return (
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-border/60 bg-muted">
            {imageUrl ? (
              <div
                role="img"
                aria-label={`Ảnh ${dishName}`}
                className="h-full w-full bg-cover bg-center"
                style={{ backgroundImage: `url(${imageUrl})` }}
              />
            ) : (
              <ImageOff className="size-4 text-muted-foreground" />
            )}
          </div>
        )
      },
      enableSorting: false,
    },
    {
      accessorKey: 'name',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Tên món
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <p className="font-medium leading-snug">{row.getValue('name')}</p>
          <p className="text-xs text-muted-foreground">
            {row.original.prepMinutes} phút chuẩn bị · {row.original.options.length} tuỳ chọn
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'categoryName',
      header: 'Danh mục',
      cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.getValue('categoryName')}</span>,
    },
    {
      accessorKey: 'priceVnd',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Giá
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.getValue('priceVnd') as number)}</span>,
    },
    {
      accessorKey: 'status',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Trạng thái
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => {
        const status = row.getValue('status') as MenuItemStatus
        const config = statusConfig[status]

        if (!config) {
          return <span>{status}</span>
        }

        const StatusIcon = config.icon

        return (
          <Badge
            variant="outline"
            className={cn('gap-1.5 px-2 py-0.5 font-medium transition-colors', config.className)}
          >
            <StatusIcon className="size-3.5" />
            {config.label}
          </Badge>
        )
      },
      filterFn: (row, id, value) => {
        const selectedValues = Array.isArray(value) ? (value as string[]) : []
        return selectedValues.includes(row.getValue(id) as string)
      },
    },
    {
      accessorKey: 'description',
      header: 'Mô tả',
      cell: ({ row }) => {
        const description = (row.getValue('description') as string | null) ?? ''
        const preview = description.length > 72 ? `${description.slice(0, 69)}...` : description

        return (
          <p className="max-w-[20rem] text-sm text-muted-foreground" title={description}>
            {preview || '—'}
          </p>
        )
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => <DishActions dish={row.original} onEdit={onEdit} />,
    },
  ]
}
