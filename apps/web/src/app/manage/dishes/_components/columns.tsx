import DishActions from '@/app/manage/dishes/_components/dish-actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatCurrency } from '@/lib/utils/currency'
import type { MenuItemStatus, MenuItemType } from '@seatly/shared'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowsDownUpIcon } from '@phosphor-icons/react/dist/csr/ArrowsDownUp'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ImageBrokenIcon } from '@phosphor-icons/react/dist/csr/ImageBroken'
import { RecordIcon } from '@phosphor-icons/react/dist/csr/Record'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'

interface DishStatusConfig {
  label: string
  icon: PhosphorIcon
  variant: 'success' | 'warning' | 'neutral'
}

const statusConfig: Record<MenuItemStatus, DishStatusConfig> = {
  ACTIVE: {
    label: 'Đang bán',
    icon: CheckCircleIcon,
    variant: 'success',
  },
  SOLD_OUT: {
    label: 'Tạm hết',
    icon: RecordIcon,
    variant: 'warning',
  },
  HIDDEN: {
    label: 'Đã ẩn',
    icon: XCircleIcon,
    variant: 'neutral',
  },
}

interface CreateDishColumnsOptions {
  onEdit: (dish: MenuItemType) => void
}

export const createDishColumns = ({ onEdit }: CreateDishColumnsOptions): ColumnDef<MenuItemType>[] => {
  return [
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
              <ImageBrokenIcon className="size-4 text-muted-foreground" />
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
            <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <p className="font-medium leading-snug">{row.getValue('name')}</p>
          <p className="text-xs whitespace-nowrap text-muted-foreground">
            {row.original.prepMinutes} phút chuẩn bị · {row.original.options.length} tuỳ chọn
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'categoryName',
      header: () => <span className="whitespace-nowrap">Danh mục</span>,
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap text-muted-foreground">{row.getValue('categoryName')}</span>
      ),
    },
    {
      accessorKey: 'priceVnd',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Giá
            <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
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
            <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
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
          <Badge variant={config.variant} className={cn('gap-1.5 px-2 py-0.5 font-medium transition-colors')}>
            <StatusIcon className="size-3.5" aria-hidden="true" />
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
