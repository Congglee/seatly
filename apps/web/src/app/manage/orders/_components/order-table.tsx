import { createOrderColumns } from '@/app/manage/orders/_components/columns'
import EditOrder from '@/app/manage/orders/_components/edit-order'
import NewOrder from '@/app/manage/orders/_components/new-order'
import OrderSkeleton from '@/app/manage/orders/_components/order-skeleton'
import OrderStatics from '@/app/manage/orders/_components/order-statics'
import OrderStatusFilter from '@/app/manage/orders/_components/order-status-filter'
import { useOrderTableData } from '@/app/manage/orders/hooks/use-order-table-data'
import AutoPagination from '@/components/auto-pagination'
import DataTable from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { mockOrders, mockTables } from '@/constants/mock-data'
import { DEFAULT_LIMIT } from '@/constants/pagination'
import type { MockOrderStatusValue } from '@/constants/type'
import { toTimestamp } from '@/lib/utils/date'
import type { MockOrderType } from '@/schemas/order.schema'
import { Plus, X } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'

interface OrderTableProps {
  fromDate: Date
  toDate: Date
}

export default function OrderTable({ fromDate, toDate }: OrderTableProps) {
  const [orders, setOrders] = useState<MockOrderType[]>(mockOrders)
  const [newOrderOpen, setNewOrderOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState<MockOrderType | null>(null)

  const fromTimestamp = toTimestamp(fromDate)
  const toTimestampValue = toTimestamp(toDate)

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        const createdAt = toTimestamp(order.createdAt)
        return createdAt >= fromTimestamp && createdAt <= toTimestampValue
      }),
    [orders, fromTimestamp, toTimestampValue],
  )

  const { statics, orderObjectByGuestId, servingGuestByTableNumber } = useOrderTableData(filteredOrders)
  const tableListSortedByNumber = useMemo(() => [...mockTables].sort((a, b) => a.number - b.number), [])

  const handleUpdateStatus = useCallback((order: MockOrderType, status: MockOrderStatusValue) => {
    setOrders((current) =>
      current.map((item) => (item.id === order.id ? { ...item, status, updatedAt: new Date().toISOString() } : item)),
    )
    toast.success(`Đơn ${order.id} đã được cập nhật trạng thái`)
  }, [])

  const handleEdit = useCallback((order: MockOrderType) => {
    setEditingOrder(order)
  }, [])

  const columns = useMemo(
    () => createOrderColumns({ orderObjectByGuestId, onUpdateStatus: handleUpdateStatus, onEdit: handleEdit }),
    [orderObjectByGuestId, handleUpdateStatus, handleEdit],
  )

  const handleCreated = (createdOrders: MockOrderType[]) => {
    setOrders((current) => [...createdOrders, ...current])
  }

  const handleUpdated = (order: MockOrderType) => {
    setOrders((current) => current.map((item) => (item.id === order.id ? order : item)))
  }

  return (
    <>
      <OrderStatics
        statics={statics}
        tableList={tableListSortedByNumber}
        servingGuestByTableNumber={servingGuestByTableNumber}
      />
      <DataTable
        columns={columns}
        tableData={filteredOrders}
        pageSize={DEFAULT_LIMIT}
        loadingFallback={<OrderSkeleton />}
        onRenderToolbar={(table) => {
          const isFiltered = table.getState().columnFilters.length > 0
          const hasStatusColumn = table.getColumn('status') !== null

          return (
            <div className="mb-2 flex w-full items-center justify-between gap-2 overflow-auto px-1 py-2 scroll">
              <div className="flex flex-1 items-center gap-2">
                <Input
                  placeholder="Lọc theo số bàn hoặc tên khách"
                  value={(table.getColumn('guestName')?.getFilterValue() as string | undefined) ?? ''}
                  onChange={(event) => {
                    const filterValue = event.target.value ?? ''
                    table.getColumn('guestName')?.setFilterValue(filterValue)
                  }}
                  className="h-9 w-40 lg:w-64"
                />
                {hasStatusColumn && <OrderStatusFilter column={table.getColumn('status')} />}
                {isFiltered && (
                  <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="h-8 px-2 lg:px-3">
                    Đặt lại
                    <X />
                  </Button>
                )}
              </div>
              <Button size="sm" className="h-9 gap-1" onClick={() => setNewOrderOpen(true)}>
                <Plus className="size-4" />
                Thêm đơn
              </Button>
            </div>
          )
        }}
        onRenderFooter={(table) => (
          <div className="flex items-center justify-end space-x-2 py-4">
            <div className="flex-1 py-4 text-xs text-muted-foreground">
              Hiển thị <strong>{table.getPaginationRowModel().rows.length}</strong> trên{' '}
              <strong>{table.getFilteredRowModel().rows.length}</strong> kết quả
            </div>
            <div>
              <AutoPagination
                page={table.getState().pagination.pageIndex + 1}
                pageSize={Math.max(table.getPageCount(), 1)}
                onClick={(pageNumber) =>
                  table.setPagination({
                    pageIndex: pageNumber - 1,
                    pageSize: table.getState().pagination.pageSize,
                  })
                }
              />
            </div>
          </div>
        )}
      />
      <NewOrder open={newOrderOpen} onOpenChange={setNewOrderOpen} onCreated={handleCreated} />
      <EditOrder
        order={editingOrder}
        open={editingOrder !== null}
        onOpenChange={(open) => {
          if (!open) setEditingOrder(null)
        }}
        onUpdated={handleUpdated}
      />
    </>
  )
}
