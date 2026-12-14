import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { PAGE_SIZE } from '@/constants/pagination'
import { mockGuests } from '@/constants/mock-data'
import { formatDateTimeToLocaleString, getDefaultDateRange } from '@/lib/utils/date'
import { simpleMatchText } from '@/lib/utils/text'
import type { MockGuestType } from '@/schemas/account.schema'
import type { ColumnDef } from '@tanstack/react-table'
import { useState } from 'react'
import type { DateRange } from 'react-day-picker'

const columns: ColumnDef<MockGuestType>[] = [
  {
    accessorKey: 'name',
    header: 'Khách',
    cell: ({ row }) => (
      <div className="space-y-0.5">
        <p className="font-medium leading-snug">{row.original.name}</p>
        <p className="text-xs text-muted-foreground">ID: {row.original.id}</p>
      </div>
    ),
    filterFn: (row, _columnId, filterValue) => {
      if (filterValue === undefined) return true

      return simpleMatchText(`${row.original.name} ${row.original.id}`, String(filterValue))
    },
  },
  {
    accessorKey: 'tableNumber',
    header: 'Bàn',
    cell: ({ row }) => <span className="tabular-nums">{row.original.tableNumber ?? '-'}</span>,
    filterFn: (row, _columnId, filterValue) => {
      if (filterValue === undefined) return true

      return simpleMatchText(String(row.original.tableNumber ?? ''), String(filterValue))
    },
  },
  {
    accessorKey: 'createdAt',
    header: 'Ngày tạo',
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">{formatDateTimeToLocaleString(row.original.createdAt)}</span>
    ),
  },
]

interface GuestsDialogProps {
  onGuestChoose: (guest: MockGuestType) => void
}

export default function GuestsDialog({ onGuestChoose }: GuestsDialogProps) {
  const [guestsDialogOpen, setGuestsDialogOpen] = useState(false)
  const [fromDate, setFromDate] = useState(() => getDefaultDateRange().fromDate)
  const [toDate, setToDate] = useState(() => getDefaultDateRange().toDate)
  const selectedDateRange: DateRange = {
    from: fromDate,
    to: toDate,
  }

  const handleGuestSelect = (guest: MockGuestType) => {
    onGuestChoose(guest)
    setGuestsDialogOpen(false)
  }

  const handleGuestsDialogOpenChange = (isOpen: boolean) => {
    setGuestsDialogOpen(isOpen)

    if (!isOpen) {
      const nextDateRange = getDefaultDateRange()
      setFromDate(nextDateRange.fromDate)
      setToDate(nextDateRange.toDate)
    }
  }

  const handleResetDateFilter = () => {
    const nextDateRange = getDefaultDateRange()
    setFromDate(nextDateRange.fromDate)
    setToDate(nextDateRange.toDate)
  }

  const handleDateRangeChange = ({ from, to }: { from: Date; to: Date }) => {
    setFromDate(from)
    setToDate(to)
  }

  return (
    <Dialog open={guestsDialogOpen} onOpenChange={handleGuestsDialogOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">Chọn khách</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>Chọn khách hiện có</DialogTitle>
        </DialogHeader>
        <DataTable
          columns={columns}
          tableData={mockGuests}
          pageSize={PAGE_SIZE}
          emptyMessage="Không tìm thấy khách phù hợp."
          onRenderToolbar={(table) => (
            <div className="flex flex-col gap-3 px-1 py-4">
              <div className="flex flex-wrap gap-2">
                <Input
                  placeholder="Lọc theo tên khách hoặc ID"
                  value={(table.getColumn('name')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('name')?.setFilterValue(event.target.value)}
                  className="h-9 w-full sm:w-56"
                />
                <Input
                  placeholder="Lọc theo bàn"
                  value={(table.getColumn('tableNumber')?.getFilterValue() as string) ?? ''}
                  onChange={(event) => table.getColumn('tableNumber')?.setFilterValue(event.target.value)}
                  className="h-9 w-full sm:w-32"
                />
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex w-fit flex-col gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Khoảng thời gian</p>
                  <DatePicker
                    id="guest-dialog-date-range"
                    date={selectedDateRange}
                    onDateSelect={handleDateRangeChange}
                    variant="outline"
                    numberOfMonths={2}
                    className="justify-start text-left font-normal"
                    aria-label="Chọn khoảng thời gian tạo khách"
                  />
                </div>
                <Button type="button" variant="outline" onClick={handleResetDateFilter}>
                  Đặt lại ngày
                </Button>
              </div>
            </div>
          )}
          onGetRowProps={(row) => ({
            onClick: () => handleGuestSelect(row.original),
            className: 'cursor-pointer',
          })}
          onRenderFooter={(table) => (
            <div className="flex items-center justify-end space-x-2 py-4">
              <div className="flex-1 py-4 text-xs text-muted-foreground">
                Hiển thị <strong>{table.getPaginationRowModel().rows.length}</strong> trên{' '}
                <strong>{table.getFilteredRowModel().rows.length}</strong> kết quả
              </div>
              {table.getPageCount() > 1 && (
                <div>
                  <AutoPagination
                    page={table.getState().pagination.pageIndex + 1}
                    pageSize={table.getPageCount()}
                    onClick={(pageNumber) =>
                      table.setPagination({
                        pageIndex: pageNumber - 1,
                        pageSize: PAGE_SIZE,
                      })
                    }
                  />
                </div>
              )}
            </div>
          )}
        />
      </DialogContent>
    </Dialog>
  )
}
