import TableActions from '@/app/manage/tables/_components/table-actions'
import TableStatusBadge from '@/components/table-status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { StaffTableType } from '@seatly/shared'
import type { ColumnDef } from '@tanstack/react-table'
import { ArrowsDownUpIcon } from '@phosphor-icons/react/dist/csr/ArrowsDownUp'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'

interface CreateTableColumnsOptions {
  onOpenService: (table: StaffTableType) => void
  onOpenConfig: (table: StaffTableType) => void
}

export const createTableColumns = ({
  onOpenService,
  onOpenConfig,
}: CreateTableColumnsOptions): ColumnDef<StaffTableType>[] => {
  return [
    {
      accessorKey: 'name',
      header: ({ column }) => {
        return (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
            Tên bàn
            <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
          </Button>
        )
      },
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onOpenService(row.original)}
          title={`Mở chi tiết phục vụ ${row.getValue('name')}`}
          className="rounded-sm text-left font-semibold text-primary-ink underline decoration-primary-ink/40 underline-offset-4 hover:decoration-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card focus-visible:outline-none"
        >
          {row.getValue('name')}
        </button>
      ),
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
            <ArrowsDownUpIcon className="ml-2 h-4 w-4" />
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
            <Badge variant="success" className="gap-1.5 whitespace-nowrap px-2 py-0.5 font-medium">
              <CheckCircleIcon className="size-3.5" aria-hidden="true" />
              Trống
            </Badge>
          )
        }

        return (
          <div className="space-y-1">
            <Badge variant="warning" className="whitespace-nowrap px-2 py-0.5 font-medium">
              Có khách · {session.elapsedMinutes} phút
            </Badge>
            <p className="text-xs text-muted-foreground tabular-nums">{session.openTabCount} nhóm thanh toán đang mở</p>
            {session.isLongSession ? (
              <p className="flex items-center gap-1 text-xs font-medium text-status-warning">
                <WarningIcon className="size-3.5" aria-hidden="true" />
                Phiên kéo dài
              </p>
            ) : null}
          </div>
        )
      },
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">Thao tác</span>,
      cell: ({ row }) => (
        <TableActions table={row.original} onOpenService={onOpenService} onOpenConfig={onOpenConfig} />
      ),
    },
  ]
}
