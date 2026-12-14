import TableActions from '@/app/manage/tables/_components/table-actions'
import QRCodeTable from '@/components/qrcode-table'
import TableStatusBadge from '@/components/table-status-badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { MockTableType } from '@/schemas/table.schema'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowUpDown } from 'lucide-react'

interface CreateTableColumnsOptions {
  onEdit: (table: MockTableType) => void
  onDelete: (table: MockTableType) => void
}

export function createTableColumns({ onEdit, onDelete }: CreateTableColumnsOptions): ColumnDef<MockTableType>[] {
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
      accessorKey: 'number',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Số bàn
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => <span className="font-medium tabular-nums">{row.getValue('number')}</span>,
      filterFn: (row, id, value) => String(row.getValue(id)).includes(String(value ?? '')),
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
      cell: ({ row }) => <span className="tabular-nums">{row.getValue('capacity')}</span>,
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
        const status = row.getValue('status') as string
        return <TableStatusBadge status={status} />
      },
      filterFn: (row, id, value) => {
        const selectedValues = Array.isArray(value) ? (value as string[]) : []
        return selectedValues.includes(row.getValue(id) as string)
      },
    },
    {
      accessorKey: 'token',
      header: 'Mã QR',
      cell: ({ row }) => (
        <div className="py-1">
          <QRCodeTable
            token={row.getValue('token') as string}
            tableNumber={row.getValue('number') as number}
            width={100}
          />
        </div>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => <TableActions table={row.original} onEdit={onEdit} onDelete={onDelete} />,
    },
  ]
}
