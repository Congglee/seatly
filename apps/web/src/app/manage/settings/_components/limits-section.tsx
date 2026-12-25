import SettingsSection from '@/app/manage/settings/_components/settings-section'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useLimitsQuery } from '@/queries/use-guardrails'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { GaugeIcon } from '@phosphor-icons/react/dist/csr/Gauge'
import { SquareIcon } from '@phosphor-icons/react/dist/csr/Square'
import { UsersIcon } from '@phosphor-icons/react/dist/csr/Users'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'

export default function LimitsSection() {
  const limitsQuery = useLimitsQuery()
  const limits = limitsQuery.data

  const items = limits
    ? [
        {
          label: 'Bàn',
          used: limits.usedTables,
          max: limits.maxTables,
          hint: 'Không tính bàn đang tạm ngưng.',
          icon: SquareIcon,
        },
        {
          label: 'Món',
          used: limits.usedMenuItems,
          max: limits.maxMenuItems,
          hint: 'Gồm món đang bán và tạm hết; không tính món đang ẩn.',
          icon: ForkKnifeIcon,
        },
        {
          label: 'Nhân viên',
          used: limits.usedStaff,
          max: limits.maxStaff,
          hint: 'Không tính Chủ quán; áp dụng khi tạo hoặc kích hoạt nhân viên.',
          icon: UsersIcon,
        },
      ]
    : []

  return (
    <SettingsSection
      title="Hạn mức sử dụng"
      description="Giới hạn số bàn, món và nhân viên đang hoạt động của quán. Hạn mức do hệ thống quy định và chỉ xem, không thể chỉnh sửa."
      icon={GaugeIcon}
    >
      {limitsQuery.isLoading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-3 w-44" />
            </div>
          ))}
        </div>
      ) : limitsQuery.isError ? (
        <Alert variant="destructive">
          <WarningCircleIcon />
          <AlertTitle>Không thể tải hạn mức sử dụng</AlertTitle>
          <AlertDescription>{getApiErrorMessage(limitsQuery.error)}</AlertDescription>
          <div className="col-start-2 mt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 gap-1.5 rounded-lg px-3 text-xs hover:bg-muted hover:text-foreground"
              onClick={() => void limitsQuery.refetch()}
            >
              <ArrowsClockwiseIcon className="size-3.5" />
              Thử lại
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {items.map(({ label, used, max, hint, icon: Icon }) => {
            const percent = Math.min(100, Math.round((used / max) * 100))
            const remaining = Math.max(0, max - used)

            return (
              <div key={label} className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <h4 className="text-sm font-medium">{label}</h4>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {used.toLocaleString('vi-VN')} / {max.toLocaleString('vi-VN')}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${label} đã sử dụng`}
                  aria-valuemin={0}
                  aria-valuemax={max}
                  aria-valuenow={used}
                  className="h-2 overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full rounded-full bg-foreground/80" style={{ width: `${percent}%` }} />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <p className="max-w-[28ch] text-xs leading-relaxed text-muted-foreground">{hint}</p>
                  {remaining === 0 ? (
                    <span className="shrink-0 text-xs font-medium text-destructive">Đã đạt hạn mức</span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      Còn {remaining.toLocaleString('vi-VN')}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </SettingsSection>
  )
}
