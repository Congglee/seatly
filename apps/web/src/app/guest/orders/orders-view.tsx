'use client'

import OrderItemCard from '@/app/guest/orders/_components/order-item-card'
import OrdersEmptyState from '@/app/guest/orders/_components/orders-empty-state'
import OrdersSummaryFooter from '@/app/guest/orders/_components/orders-summary-footer'
import PaymentQRDialog from '@/app/guest/orders/_components/payment-qr-dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { mockOrders, mockPayment } from '@/constants/mock-data'
import { MockOrderStatus, type MockOrderStatusValue } from '@/constants/type'
import { cn } from '@/lib/utils'
import { toTimestamp } from '@/lib/utils/date'
import type { MockCreateGuestQrPaymentResType } from '@/schemas/payment.schema'
import type { MockGetOrdersResType } from '@/schemas/order.schema'
import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

const STATUS_GROUPS = {
  active: {
    label: 'Đang xử lý',
    statuses: [MockOrderStatus.Pending, MockOrderStatus.Processing] as MockOrderStatusValue[],
  },
  completed: {
    label: 'Đã giao',
    statuses: [MockOrderStatus.Delivered] as MockOrderStatusValue[],
  },
  settled: {
    label: 'Đã kết thúc',
    statuses: [MockOrderStatus.Paid, MockOrderStatus.Rejected] as MockOrderStatusValue[],
  },
} as const

type StatusGroupKey = keyof typeof STATUS_GROUPS
type GuestOrder = MockGetOrdersResType['data']['items'][number]
type GuestQrPayment = MockCreateGuestQrPaymentResType['data']

const GROUP_ORDER: StatusGroupKey[] = ['active', 'completed', 'settled']

export default function OrdersView() {
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [currentPayment, setCurrentPayment] = useState<GuestQrPayment | null>(null)
  const [isCheckingPaymentStatus, setIsCheckingPaymentStatus] = useState(false)

  const orders = useMemo(() => mockOrders.filter((order) => order.guestId === 'guest-1'), [])

  const groupedOrders = useMemo(() => {
    const groups: Record<StatusGroupKey, GuestOrder[]> = { active: [], completed: [], settled: [] }

    for (const order of orders) {
      for (const groupKey of GROUP_ORDER) {
        if (STATUS_GROUPS[groupKey].statuses.includes(order.status)) {
          groups[groupKey].push(order)
          break
        }
      }
    }

    for (const groupKey of GROUP_ORDER) {
      groups[groupKey].sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt))
    }

    return groups
  }, [orders])

  const totals = useMemo(() => {
    let unpaidTotal = 0
    let unpaidCount = 0
    let paidTotal = 0
    let paidCount = 0

    for (const order of orders) {
      const lineTotal = order.dishSnapshot.price * order.quantity
      if (order.status === MockOrderStatus.Paid) {
        paidTotal += lineTotal
        paidCount += 1
      } else if (order.status !== MockOrderStatus.Rejected) {
        unpaidTotal += lineTotal
        unpaidCount += 1
      }
    }

    return { unpaidTotal, unpaidCount, paidTotal, paidCount }
  }, [orders])

  const hasOrders = orders.length > 0
  const hasFooter = totals.unpaidCount > 0 || totals.paidCount > 0

  const openPayment = () => {
    setCurrentPayment(mockPayment.data)
    setPaymentDialogOpen(true)
  }

  const checkPaymentStatus = () => {
    if (isCheckingPaymentStatus) return
    setIsCheckingPaymentStatus(true)
    window.setTimeout(() => {
      setIsCheckingPaymentStatus(false)
      toast.info('Chưa ghi nhận thanh toán mới (UI demo)')
    }, 600)
  }

  return (
    <>
      <div className="mx-auto w-full max-w-lg px-4 pt-5 pb-2">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">Đơn của bạn</h1>
              {hasOrders && (
                <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                  </span>
                  Trực tiếp
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Theo dõi trạng thái món ăn theo thời gian thực.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-8 shrink-0 rounded-lg border-border/60 px-2.5 text-xs font-medium transition-transform duration-100 active:scale-[0.98]"
          >
            <Link href="/guest/menu">
              <Plus className="size-3.5" strokeWidth={2} />
              Thêm món
            </Link>
          </Button>
        </div>
      </div>
      <Separator className="mx-auto w-full max-w-lg bg-border/40" />
      <div className={cn('mx-auto w-full max-w-lg flex-1 px-4 py-3', hasFooter ? 'pb-44' : 'pb-8')}>
        {!hasOrders ? (
          <OrdersEmptyState />
        ) : (
          <div className="space-y-5">
            {GROUP_ORDER.map((groupKey) => {
              const groupedOrderItems = groupedOrders[groupKey]
              if (groupedOrderItems.length === 0) return null

              const group = STATUS_GROUPS[groupKey]

              return (
                <section key={groupKey} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                      {group.label}
                    </h2>
                    <span className="text-[10px] font-medium text-muted-foreground/60 tabular-nums">
                      ({groupedOrderItems.length})
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {groupedOrderItems.map((order) => (
                      <OrderItemCard key={order.id} order={order} />
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </div>
      <OrdersSummaryFooter
        unpaidTotal={totals.unpaidTotal}
        unpaidCount={totals.unpaidCount}
        paidTotal={totals.paidTotal}
        paidCount={totals.paidCount}
        onOpenPayment={openPayment}
      />
      <PaymentQRDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        payment={currentPayment}
        isCreating={false}
        isPaid={false}
        onCreatePayment={openPayment}
        onCheckStatus={checkPaymentStatus}
        isCheckingStatus={isCheckingPaymentStatus}
      />
    </>
  )
}
