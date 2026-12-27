'use client'

import GuestCartSheet from '@/app/guest/menu/_components/guest-cart-sheet'
import MenuDishCard from '@/app/guest/menu/_components/menu-dish-card'
import MenuEmptyState from '@/app/guest/menu/_components/menu-empty-state'
import MenuOrderSummary from '@/app/guest/menu/_components/menu-order-summary'
import MenuSkeleton from '@/app/guest/menu/_components/menu-skeleton'
import GuestPaymentSuccess from '@/components/guest-payment-success'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useGuestCart } from '@/app/guest/menu/hooks/use-guest-cart'
import { useConfirm } from '@/hooks/use-confirm'
import { useGuestSessionOutcome } from '@/hooks/use-guest-session-outcome'
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { isMissingGuestTab } from '@/lib/guest/errors'
import { HttpError } from '@/lib/http'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { guestQueryKeys, useGuestMenuQuery, useGuestTabQuery } from '@/queries/use-guest'
import { orderQueryKeys, useCreateGuestOrderBatchMutation } from '@/queries/use-orders'
import { paymentQrQueryKeys } from '@/queries/use-vietqr'
import type { GuestMenuItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { QrCodeIcon } from '@phosphor-icons/react/dist/csr/QrCode'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

export default function GuestMenuView() {
  const queryClient = useQueryClient()
  const tabQuery = useGuestTabQuery()
  const menuQuery = useGuestMenuQuery()
  const createBatchMutation = useCreateGuestOrderBatchMutation()
  const tabDetail = tabQuery.data
  const session = tabDetail?.session
  const tab = tabDetail?.tab
  const { paidResult, isResolving, handleRealtimeEvent } = useGuestSessionOutcome({
    tabDetail,
    tabError: tabQuery.error,
  })
  const orderingPaused = Boolean(tab?.orderingPaused)
  const {
    lines,
    totalItems,
    totalPrice,
    changeDishQuantity,
    setDishOptionIds,
    setLineNote,
    updateQuantity,
    removeLine,
    clearCart,
    getDishQuantity,
    getDishOptionIds,
  } = useGuestCart()
  const [ConfirmationDialog, confirm] = useConfirm({
    title: 'Đặt lại lựa chọn?',
    description: 'Bạn có chắc muốn xoá toàn bộ món, tuỳ chọn và ghi chú đã chọn?',
    confirmLabel: 'Đặt lại lựa chọn',
    variant: 'destructive',
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const idempotencyKeyRef = useRef<string | null>(null)

  useOrderRealtime({
    mode: 'guest',
    enabled: Boolean(tabDetail) && !tabQuery.isError && !paidResult,
    onEvent: (event) => {
      if (handleRealtimeEvent(event)) return
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.tab })
      void queryClient.invalidateQueries({ queryKey: guestQueryKeys.menu })
      void queryClient.invalidateQueries({ queryKey: orderQueryKeys.guestOrders })
      void queryClient.invalidateQueries({ queryKey: paymentQrQueryKeys.guest })
    },
    onConnect: () => {
      void tabQuery.refetch()
      void menuQuery.refetch()
    },
  })

  useEffect(() => {
    if (orderingPaused) {
      setCartOpen(false)
    }
  }, [orderingPaused])

  const categories = useMemo(() => menuQuery.data?.categories ?? [], [menuQuery.data?.categories])

  const visibleCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return categories
      .map((category) => {
        const items = category.items
          .filter((item) => {
            if (!query) return true
            return item.name.toLowerCase().includes(query) || (item.description ?? '').toLowerCase().includes(query)
          })
          .sort((a, b) => Number(b.isOrderable) - Number(a.isOrderable))

        return { ...category, items }
      })
      .filter((category) => category.items.length > 0)
  }, [categories, searchQuery])

  const totalVisibleItems = visibleCategories.reduce((total, category) => total + category.items.length, 0)
  const firstVisibleDishId = visibleCategories[0]?.items[0]?.id ?? null

  const handleDishQuantityChange = (dish: GuestMenuItemType, delta: number) => {
    changeDishQuantity(dish, delta)
    idempotencyKeyRef.current = null
  }

  const handleDishOptionIdsChange = (dish: GuestMenuItemType, optionIds: string[]) => {
    setDishOptionIds(dish, optionIds)
    idempotencyKeyRef.current = null
  }

  const handleNoteChange = (key: string, note: string) => {
    setLineNote(key, note)
    idempotencyKeyRef.current = null
  }

  const handleUpdateQuantity = (key: string, quantity: number) => {
    updateQuantity(key, quantity)
    idempotencyKeyRef.current = null
  }

  const handleRemoveLine = (key: string) => {
    removeLine(key)
    idempotencyKeyRef.current = null
  }

  const handleResetSelection = async () => {
    if (totalItems === 0) return

    const confirmed = await confirm({
      title: `Đặt lại ${totalItems} món đã chọn?`,
      description: `Bạn có chắc muốn xoá toàn bộ ${totalItems} món đã chọn, cùng tuỳ chọn và ghi chú?`,
      confirmLabel: 'Đặt lại lựa chọn',
    })

    if (!confirmed) return

    clearCart()
    idempotencyKeyRef.current = null
    toast.success('Đã đặt lại lựa chọn món')
  }

  const handleSubmitCart = async () => {
    if (lines.length === 0 || createBatchMutation.isPending) return
    if (orderingPaused) {
      toast.info('Đã nhận đủ tiền thanh toán cho nhóm, tạm khóa gọi thêm cho tới khi giao xong.')
      setCartOpen(false)
      return
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID()
    }

    try {
      await createBatchMutation.mutateAsync({
        idempotencyKey: idempotencyKeyRef.current,
        items: lines.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          note: line.note.trim() || undefined,
          optionIds: line.options.map((option) => option.id),
        })),
      })
      const sentCount = totalItems

      clearCart()
      idempotencyKeyRef.current = null
      setCartOpen(false)
      toast.success(`Đã gửi ${sentCount} món tới bếp`, {
        description: 'Bạn có thể theo dõi trạng thái trong mục Đơn của nhóm.',
      })
    } catch (error) {
      toast.error(getApiErrorMessage(error))

      if (error instanceof HttpError && [409, 422].includes(error.status)) {
        void menuQuery.refetch()
        void tabQuery.refetch()
      }
    }
  }

  if (paidResult) {
    return (
      <GuestPaymentSuccess
        tableName={paidResult.tableName}
        tabLabel={paidResult.tabLabel}
        payment={paidResult.payment}
      />
    )
  }

  if (tabQuery.isLoading || menuQuery.isLoading || isResolving) {
    return (
      <div
        className="mx-auto w-full max-w-lg space-y-4 px-4 pt-5 pb-8"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <span className="sr-only">Đang tải thực đơn...</span>
        <div className="space-y-2">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Thực đơn</h1>
          <Skeleton className="h-4 w-52" />
        </div>
        <MenuSkeleton />
      </div>
    )
  }

  if (tabQuery.isError && isMissingGuestTab(tabQuery.error)) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-muted/60">
          <QrCodeIcon className="size-7 text-muted-foreground" weight="duotone" />
        </div>
        <div className="max-w-[300px] space-y-1.5">
          <h1 className="text-base font-semibold text-foreground">Cần quét mã QR tại bàn</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Nhóm thanh toán chưa được mở hoặc đã kết thúc. Vui lòng quét mã QR trên bàn để chọn hoặc tạo nhóm mới.
          </p>
        </div>
      </div>
    )
  }

  if (tabQuery.isError || menuQuery.isError || !session || !tab) {
    const error = tabQuery.error ?? menuQuery.error

    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <div className="max-w-[300px] space-y-1.5">
          <h1 className="text-base font-semibold text-foreground">Không thể tải thực đơn</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{getApiErrorMessage(error)}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            void tabQuery.refetch()
            void menuQuery.refetch()
          }}
        >
          <ArrowsClockwiseIcon className="size-4" />
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Thực đơn</h1>
            <p className="text-sm leading-relaxed wrap-anywhere text-muted-foreground">
              {session.table.name} · {tab.label} · Đã mở {session.elapsedMinutes} phút
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="group h-11 shrink-0 gap-1.5 rounded-xl border-border/60 px-2.5 text-xs font-medium transition-none"
          >
            <Link href="/guest/orders">
              <ClipboardTextIcon className="size-3.5" weight="regular" />
              Đơn của nhóm
              {tab.unpaidItemCount > 0 ? (
                <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary-ink tabular-nums group-hover:bg-accent-foreground/10 group-hover:text-accent-foreground">
                  {tab.unpaidItemCount}
                </span>
              ) : null}
            </Link>
          </Button>
        </div>
        {tab.settlementStatus === 'WAITING_SERVICE' ? (
          <Alert className="border-status-success-border bg-status-success-surface text-status-success">
            <WarningIcon />
            <AlertTitle>Đã nhận thanh toán cho nhóm, đang chờ giao đủ món</AlertTitle>
            <AlertDescription className="text-xs leading-relaxed text-status-success/90">
              Tạm khóa gọi thêm món cho nhóm của bạn tới khi nhân viên giao xong. Bạn vẫn xem được đơn và gọi nhân viên
              nếu cần.
            </AlertDescription>
          </Alert>
        ) : tab.settlementStatus === 'REVIEW' ? (
          <Alert className="border-status-warning-border bg-status-warning-surface text-status-warning">
            <WarningIcon />
            <AlertTitle>Quán đang kiểm tra thanh toán của nhóm</AlertTitle>
            <AlertDescription className="text-xs leading-relaxed text-status-warning/90">
              {tab.orderingPaused
                ? 'Tạm khóa gọi thêm món cho nhóm của bạn tới khi chủ quán xử lý xong. Vui lòng không chuyển thêm tiền.'
                : 'Vui lòng không chuyển thêm tiền. Liên hệ nhân viên nếu cần hỗ trợ.'}
            </AlertDescription>
          </Alert>
        ) : session.isLongSession ? (
          <Alert className="border-status-warning-border bg-status-warning-surface text-status-warning">
            <WarningIcon />
            <AlertTitle>Kiểm tra lại đơn của nhóm</AlertTitle>
            <AlertDescription className="flex flex-col gap-1 text-xs text-status-warning/90 [&_p:not(:last-child)]:mb-0">
              {tab.unpaidItemCount > 0 ? (
                <p className="font-medium">Nhóm của bạn còn {tab.unpaidItemCount} món chưa thanh toán.</p>
              ) : null}
              <p>Nếu có món bạn không gọi, hãy báo nhân viên.</p>
            </AlertDescription>
          </Alert>
        ) : tab.unpaidItemCount > 0 ? (
          <p className="text-sm font-medium">Nhóm của bạn còn {tab.unpaidItemCount} món chưa thanh toán.</p>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-lg space-y-3.5 px-4 pb-2">
        <div className="relative">
          <MagnifyingGlassIcon
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            weight="light"
          />
          <Input
            type="text"
            placeholder="Tìm món ăn..."
            aria-label="Tìm món ăn"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="h-11 rounded-xl border-border/60 bg-muted/40 pr-4 pl-9 transition-colors duration-200"
          />
        </div>
        <Separator className="bg-border/40" />
        {totalVisibleItems > 0 ? (
          <p className="text-xs leading-snug text-muted-foreground tabular-nums">
            {totalVisibleItems} món trong thực đơn
          </p>
        ) : null}
      </div>
      <div className={cn('mx-auto w-full max-w-lg flex-1 px-4 py-3', totalItems > 0 ? 'pb-36' : 'pb-8')}>
        {totalVisibleItems === 0 ? (
          <MenuEmptyState isSearch={searchQuery.trim().length > 0} onClearSearch={() => setSearchQuery('')} />
        ) : (
          <div className="space-y-5">
            {visibleCategories.map((category) => (
              <section key={category.id} className="space-y-3">
                <h2 className="text-base font-semibold tracking-tight text-foreground">{category.name}</h2>
                <div className="space-y-3">
                  {category.items.map((dish) => (
                    <MenuDishCard
                      key={dish.id}
                      dish={dish}
                      quantity={getDishQuantity(dish.id)}
                      selectedOptionIds={getDishOptionIds(dish.id)}
                      onIncrement={(target) => handleDishQuantityChange(target, 1)}
                      onDecrement={(target) => handleDishQuantityChange(target, -1)}
                      onOptionIdsChange={handleDishOptionIdsChange}
                      disabled={orderingPaused}
                      priority={dish.id === firstVisibleDishId}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
      <MenuOrderSummary
        totalItems={totalItems}
        totalPrice={totalPrice}
        orderingPaused={orderingPaused}
        onOpenCart={() => setCartOpen(true)}
        onReset={() => void handleResetSelection()}
      />
      <GuestCartSheet
        contextLabel={`${session.table.name} · ${tab.label}`}
        open={cartOpen}
        onOpenChange={setCartOpen}
        lines={lines}
        totalItems={totalItems}
        totalPrice={totalPrice}
        isSubmitting={createBatchMutation.isPending}
        orderingPaused={orderingPaused}
        onUpdateQuantity={handleUpdateQuantity}
        onNoteChange={handleNoteChange}
        onRemove={handleRemoveLine}
        onSubmit={() => void handleSubmitCart()}
      />
      <ConfirmationDialog />
    </>
  )
}
