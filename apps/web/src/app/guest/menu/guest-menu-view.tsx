'use client'

import MenuDishCard from '@/app/guest/menu/_components/menu-dish-card'
import MenuEmptyState from '@/app/guest/menu/_components/menu-empty-state'
import MenuSkeleton from '@/app/guest/menu/_components/menu-skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { HttpError } from '@/lib/http'
import { useGuestMenuQuery, useGuestSessionQuery } from '@/queries/use-guest'
import { AlertTriangle, QrCode, RefreshCw, Search, Users } from 'lucide-react'
import { useMemo, useState } from 'react'

const isMissingGuestSession = (error: unknown) => {
  return error instanceof HttpError && [401, 404, 409].includes(error.status)
}

const GuestMenuView = () => {
  const sessionQuery = useGuestSessionQuery()
  const menuQuery = useGuestMenuQuery()
  const [searchQuery, setSearchQuery] = useState('')

  const categories = useMemo(() => menuQuery.data?.categories ?? [], [menuQuery.data?.categories])
  const session = sessionQuery.data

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

  if (sessionQuery.isLoading || menuQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-5 pb-8">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">Thực đơn</h1>
          <p className="text-sm text-muted-foreground">Đang tải thực đơn của bàn...</p>
        </div>
        <MenuSkeleton />
      </div>
    )
  }

  if (sessionQuery.isError && isMissingGuestSession(sessionQuery.error)) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-muted/60">
          <QrCode className="size-7 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <div className="max-w-[300px] space-y-1.5">
          <h1 className="text-base font-semibold text-foreground">Cần quét mã QR tại bàn</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Phiên bàn chưa được mở hoặc đã kết thúc. Vui lòng quét mã QR trên bàn để bắt đầu hoặc tham gia phiên đang
            mở.
          </p>
        </div>
      </div>
    )
  }

  if (sessionQuery.isError || menuQuery.isError || !session) {
    const error = sessionQuery.error ?? menuQuery.error

    return (
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <div className="max-w-[300px] space-y-1.5">
          <h1 className="text-base font-semibold text-foreground">Không thể tải thực đơn</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{getApiErrorMessage(error)}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            void sessionQuery.refetch()
            void menuQuery.refetch()
          }}
        >
          <RefreshCw className="size-4" />
          Thử lại
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="mx-auto w-full max-w-lg space-y-4 px-4 pt-5 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">Thực đơn</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {session.guestDisplayName || session.table.name} · Đã {session.elapsedMinutes} phút
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
            <Users className="size-3.5" strokeWidth={1.5} />
            {session.table.name}
          </div>
        </div>
        {session.unpaidItemCount > 0 || session.isLongSession ? (
          <div className="space-y-1.5 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
            {session.unpaidItemCount > 0 ? (
              <p className="font-medium">Bạn còn {session.unpaidItemCount} món chưa thanh toán trong phiên này.</p>
            ) : null}
            {session.isLongSession ? (
              <p className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Phiên đã kéo dài {session.elapsedMinutes} phút. Vui lòng liên hệ nhân viên nếu cần hỗ trợ.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-lg space-y-3.5 px-4 pb-2">
        <div className="relative">
          <Search
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/60"
            strokeWidth={1.5}
          />
          <Input
            type="text"
            placeholder="Tìm món ăn..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="h-10 rounded-xl border-border/60 bg-muted/40 pr-4 pl-9 text-sm transition-colors duration-200 placeholder:text-muted-foreground/50 focus-visible:border-primary/50 focus-visible:ring-primary/30"
          />
        </div>
        <Separator className="bg-border/40" />
        {totalVisibleItems > 0 ? (
          <p className="text-xs leading-snug text-muted-foreground tabular-nums">
            {totalVisibleItems} món trong thực đơn
          </p>
        ) : null}
      </div>
      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-3 pb-8">
        {totalVisibleItems === 0 ? (
          <MenuEmptyState />
        ) : (
          <div className="space-y-5">
            {visibleCategories.map((category) => (
              <section key={category.id} className="space-y-3">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">{category.name}</h2>
                <div className="space-y-3">
                  {category.items.map((dish) => (
                    <MenuDishCard key={dish.id} dish={dish} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export default GuestMenuView
