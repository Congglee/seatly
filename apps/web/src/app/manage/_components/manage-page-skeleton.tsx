'use client'

import AccountSkeleton from '@/app/manage/accounts/_components/account-skeleton'
import CurrentShiftSkeleton from '@/app/manage/cashier-shifts/_components/current-shift-skeleton'
import DashboardSkeleton from '@/app/manage/dashboard/_components/dashboard-skeleton'
import DishSkeleton from '@/app/manage/dishes/_components/dish-skeleton'
import KitchenQueueSkeleton from '@/app/manage/kitchen/_components/kitchen-queue-skeleton'
import SettingsSkeleton from '@/app/manage/settings/_components/settings-skeleton'
import TableSkeleton from '@/app/manage/tables/_components/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { usePathname } from 'next/navigation'

const TableToolbarSkeleton = () => (
  <div className="flex flex-col gap-3 py-1 lg:flex-row lg:items-center lg:justify-between" aria-hidden="true">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Skeleton className="h-11 w-full min-w-[12rem] sm:max-w-xs" />
      <Skeleton className="h-11 w-36" />
    </div>
    <Skeleton className="h-11 w-full sm:w-36" />
  </div>
)

const ShiftHistorySkeleton = () => (
  <div className="rounded-lg border bg-card shadow-sm" aria-hidden="true">
    <div className="flex flex-col gap-4 border-b px-6 py-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      <Skeleton className="h-11 w-28" />
    </div>
    <div className="space-y-4 p-6">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
          <Skeleton className="h-4 w-44 max-w-full" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-6 w-28 rounded-full sm:ml-auto" />
        </div>
      ))}
    </div>
  </div>
)

const OrdersRouteSkeleton = () => (
  <div className="mt-4 space-y-4" aria-hidden="true">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <Skeleton className="h-11 w-48" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-11 min-w-0 flex-1 sm:w-72" />
        <Skeleton className="size-11 shrink-0" />
      </div>
    </div>
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="mt-2 h-3 w-64 max-w-full" />
    </div>
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {Array.from({ length: 6 }).map((_, index) => (
        <Skeleton key={index} className="h-11 w-full sm:w-28" />
      ))}
    </div>
    {Array.from({ length: 2 }).map((_, index) => (
      <div key={index} className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-11 w-28" />
        </div>
        <div className="space-y-2 px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-5 w-40 max-w-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-52 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-11 w-24" />
            <Skeleton className="h-11 w-32" />
          </div>
        </div>
      </div>
    ))}
  </div>
)

const KitchenRouteSkeleton = () => (
  <div className="mt-4 space-y-4" aria-hidden="true">
    <div className="flex flex-col-reverse gap-2 xl:flex-row xl:items-center xl:justify-between">
      <div className="grid grid-cols-2 gap-x-5 gap-y-2 sm:flex sm:gap-x-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-5 w-28" />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-44 rounded-full" />
        <Skeleton className="size-11" />
      </div>
    </div>
    <KitchenQueueSkeleton />
    <div className="rounded-lg border bg-card p-5 shadow-sm">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="mt-4 h-12 w-full" />
    </div>
  </div>
)

const PaymentReviewsRouteSkeleton = () => (
  <div className="mt-4 space-y-4" aria-hidden="true">
    <div className="flex w-full gap-1 rounded-lg bg-muted p-1 md:w-fit">
      <Skeleton className="h-11 flex-1 bg-background/70 md:w-40" />
      <Skeleton className="h-11 flex-1 bg-background/70 md:w-36" />
    </div>
    <div className="rounded-lg border bg-muted/20 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-48 flex-1 space-y-2">
          <Skeleton className="h-3.5 w-full max-w-md" />
          <Skeleton className="h-3.5 w-2/3 max-w-sm" />
        </div>
        <Skeleton className="h-11 w-28" />
      </div>
    </div>
    {Array.from({ length: 2 }).map((_, index) => (
      <div key={index} className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-6 w-28 rounded-full" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Skeleton className="h-11 w-full sm:w-36" />
          <Skeleton className="h-11 w-full sm:w-32" />
        </div>
      </div>
    ))}
  </div>
)

const SettingsRouteSkeleton = () => (
  <div className="mt-4" aria-hidden="true">
    <SettingsSkeleton />
  </div>
)

const TablesRouteSkeleton = () => (
  <div className="mt-4 space-y-3">
    <TableToolbarSkeleton />
    <TableSkeleton />
  </div>
)

const DishesRouteSkeleton = () => (
  <div className="mt-4 space-y-3">
    <TableToolbarSkeleton />
    <DishSkeleton />
  </div>
)

const AccountsRouteSkeleton = () => (
  <div className="mt-4 space-y-3">
    <TableToolbarSkeleton />
    <AccountSkeleton />
  </div>
)

const GenericRouteSkeleton = () => (
  <div className="mt-4 space-y-3" aria-hidden="true">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <Skeleton className="h-10 w-full max-w-xs" />
      <Skeleton className="h-10 w-full sm:w-32" />
    </div>
    <div className="space-y-2 rounded-md border p-4">
      {Array.from({ length: 5 }).map((_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  </div>
)

export default function ManagePageSkeleton() {
  const pathname = usePathname()
  const isDashboard = pathname.startsWith('/manage/dashboard')
  const isCashierShifts = pathname.startsWith('/manage/cashier-shifts')
  const isSettings = pathname.startsWith('/manage/settings')
  const isOrders = pathname.startsWith('/manage/orders')
  const isKitchen = pathname.startsWith('/manage/kitchen')
  const isPaymentReviews = pathname.startsWith('/manage/payment-reviews')
  const isTables = pathname.startsWith('/manage/tables')
  const isDishes = pathname.startsWith('/manage/dishes')
  const isAccounts = pathname.startsWith('/manage/accounts')

  return (
    <div className="px-4 py-8 sm:px-8" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Đang tải nội dung trang quản lý...</span>
      <div className="space-y-1 border-b py-4" aria-hidden="true">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>

      {isDashboard ? (
        <div className="mt-5 space-y-5" aria-hidden="true">
          <div className="flex flex-col gap-4 border-b border-border/70 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-11 w-64 max-w-full" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Skeleton className="h-11 w-full sm:w-28" />
              <Skeleton className="h-11 w-full sm:w-28" />
            </div>
          </div>
          <DashboardSkeleton />
        </div>
      ) : null}

      {isCashierShifts ? (
        <div className="mt-5 space-y-5">
          <CurrentShiftSkeleton />
          <ShiftHistorySkeleton />
        </div>
      ) : null}

      {isSettings ? <SettingsRouteSkeleton /> : null}
      {isOrders ? <OrdersRouteSkeleton /> : null}
      {isKitchen ? <KitchenRouteSkeleton /> : null}
      {isPaymentReviews ? <PaymentReviewsRouteSkeleton /> : null}
      {isTables ? <TablesRouteSkeleton /> : null}
      {isDishes ? <DishesRouteSkeleton /> : null}
      {isAccounts ? <AccountsRouteSkeleton /> : null}
      {!isDashboard &&
      !isCashierShifts &&
      !isSettings &&
      !isOrders &&
      !isKitchen &&
      !isPaymentReviews &&
      !isTables &&
      !isDishes &&
      !isAccounts ? (
        <GenericRouteSkeleton />
      ) : null}
    </div>
  )
}
