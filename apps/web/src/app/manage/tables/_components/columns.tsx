import TableActions from '@/app/manage/tables/_components/table-actions'
import QRCodeTable from '@/components/qrcode-table'
import TableStatusBadge from '@/components/table-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { StaffTableType } from '@seatly/shared'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, ArrowUpDown, CircleCheck } from 'lucide-react'

interface CreateTableColumnsOptions {
  onEdit: (table: StaffTableType) => void
}

export const createTableColumns = ({ onEdit }: CreateTableColumnsOptions): ColumnDef<StaffTableType>[] => {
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
      accessorKey: 'name',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Tên bàn
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => <span className="font-medium">{row.getValue('name')}</span>,
      filterFn: (row, id, value) =>
        String(row.getValue(id))
          .toLowerCase()
          .includes(String(value ?? '').toLowerCase()),
    },
    {
      accessorKey: 'capacity',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Sức chứa
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => <span className="tabular-nums">{row.original.capacity ?? '—'}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái bàn',
      cell: ({ row }) => <TableStatusBadge status={row.getValue('status') as string} />,
      filterFn: (row, id, value) => {
        const selectedValues = Array.isArray(value) ? (value as string[]) : []
        return selectedValues.includes(row.getValue(id) as string)
      },
    },
    {
      id: 'occupancy',
      header: 'Phục vụ',
      cell: ({ row }) => {
        const session = row.original.currentSession

        if (!session) {
          return (
            <Badge
              variant="outline"
              className="gap-1.5 whitespace-nowrap border-emerald-500/25 bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-700 dark:border-emerald-400/20 dark:text-emerald-400"
            >
              <CircleCheck className="size-3.5" />
              Trống
            </Badge>
          )
        }

        return (
          <div className="space-y-1">
            <Badge
              variant="outline"
              className="gap-1.5 whitespace-nowrap border-amber-500/25 bg-amber-500/15 px-2 py-0.5 font-medium text-amber-700 dark:border-amber-400/20 dark:text-amber-400"
            >
              Có khách · {session.elapsedMinutes} phút
            </Badge>
            {session.isLongSession ? (
              <p className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3.5" />
                Phiên kéo dài
              </p>
            ) : null}
          </div>
        )
      },
    },
    {
      accessorKey: 'qrToken',
      header: 'Mã QR',
      cell: ({ row }) => (
        <div className="py-1">
          <QRCodeTable token={row.original.qrToken} tableName={row.original.name} width={100} />
        </div>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => <TableActions table={row.original} onEdit={onEdit} />,
    },
  ]
}
