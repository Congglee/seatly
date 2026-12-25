import SettingsSection from '@/app/manage/settings/_components/settings-section'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { STAFF_ROLE_LABELS } from '@/constants/auth'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getAuditLogChanges, getAuditLogHeading } from '@/lib/utils/audit'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { cn } from '@/lib/utils'
import { useAuditLogsQuery } from '@/queries/use-guardrails'
import type { AuditEntityType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

type AuditFilter = 'ALL' | AuditEntityType

const AUDIT_FILTER_OPTIONS: Array<{ value: AuditFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả thay đổi' },
  { value: 'MENU_ITEM', label: 'Món' },
  { value: 'MENU_OPTION', label: 'Tuỳ chọn' },
  { value: 'DINING_TABLE', label: 'Bàn' },
]

export default function AuditHistorySection() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const entityParam = searchParams.get('entity')
  const entityFilter: AuditFilter = AUDIT_FILTER_OPTIONS.some((option) => option.value === entityParam)
    ? (entityParam as AuditFilter)
    : 'ALL'
  const query = useMemo(
    () => ({
      limit: 50,
      ...(entityFilter === 'ALL' ? {} : { entityType: entityFilter }),
    }),
    [entityFilter],
  )
  const logsQuery = useAuditLogsQuery(query)
  const logs = logsQuery.data ?? []

  const updateEntityFilter = (value: AuditFilter) => {
    const next = new URLSearchParams(searchParams.toString())

    if (value === 'ALL') {
      next.delete('entity')
    } else {
      next.set('entity', value)
    }

    const queryString = next.toString()
    router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false })
  }

  return (
    <SettingsSection
      title="Lịch sử thay đổi"
      description="Nhật ký thay đổi món, tuỳ chọn và bàn gần đây, ghi rõ người thực hiện và giá trị trước/sau."
      icon={ClockCounterClockwiseIcon}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Select value={entityFilter} onValueChange={(value) => updateEntityFilter(value as AuditFilter)}>
          <SelectTrigger
            className="h-11 w-full rounded-md border border-input px-3 sm:w-[190px]"
            aria-label="Lọc lịch sử thay đổi theo loại"
          >
            <SelectValue placeholder="Lọc theo loại" />
          </SelectTrigger>
          <SelectContent>
            {AUDIT_FILTER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-11 w-full gap-2 hover:bg-muted hover:text-foreground sm:w-auto"
          disabled={logsQuery.isFetching}
          onClick={() => void logsQuery.refetch()}
        >
          <ArrowsClockwiseIcon
            className={cn('size-3.5', logsQuery.isFetching && 'motion-safe:animate-spin')}
            aria-hidden="true"
          />
          {logsQuery.isFetching ? 'Đang tải…' : 'Làm mới'}
        </Button>
      </div>

      <div className="mt-5">
        {logsQuery.isLoading ? (
          <div className="divide-y divide-border">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-64 max-w-full" />
                <div className="grid gap-2 pt-1 sm:grid-cols-2 xl:grid-cols-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : logsQuery.isError ? (
          <Alert variant="destructive">
            <WarningCircleIcon />
            <AlertTitle>Không thể tải lịch sử thay đổi</AlertTitle>
            <AlertDescription>{getApiErrorMessage(logsQuery.error)}</AlertDescription>
            <div className="col-start-2 mt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 w-full gap-1.5 rounded-lg px-3 text-xs hover:bg-muted hover:text-foreground"
                onClick={() => void logsQuery.refetch()}
              >
                <ArrowsClockwiseIcon className="size-3.5" />
                Thử lại
              </Button>
            </div>
          </Alert>
        ) : logs.length === 0 ? (
          <Empty className="border border-dashed border-border bg-card/60 p-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClockCounterClockwiseIcon />
              </EmptyMedia>
              <EmptyTitle>
                {entityFilter === 'ALL' ? 'Chưa có thay đổi nào được ghi nhận' : 'Không có thay đổi phù hợp bộ lọc'}
              </EmptyTitle>
              <EmptyDescription>
                {entityFilter === 'ALL'
                  ? 'Các thay đổi món, tuỳ chọn và bàn của quán sẽ xuất hiện tại đây.'
                  : 'Thử chọn loại thay đổi khác hoặc xóa bộ lọc.'}
              </EmptyDescription>
            </EmptyHeader>
            {entityFilter !== 'ALL' ? (
              <Button type="button" variant="outline" className="h-11" onClick={() => updateEntityFilter('ALL')}>
                <XIcon data-icon="inline-start" />
                Xóa bộ lọc
              </Button>
            ) : null}
          </Empty>
        ) : (
          <ol className="divide-y divide-border">
            {logs.map((log) => {
              const changes = getAuditLogChanges(log)

              return (
                <li key={log.id} className="flex flex-col gap-2.5 py-4 first:pt-0 last:pb-0">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-foreground">{getAuditLogHeading(log)}</p>
                    <p className="text-xs text-muted-foreground">
                      {log.actorName} · {STAFF_ROLE_LABELS[log.actorRole]} ·{' '}
                      {formatDateTimeToShortLocaleString(log.occurredAt)}
                    </p>
                  </div>
                  {changes.length > 0 ? (
                    <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {changes.map((change) => (
                        <div key={change.label} className="min-w-0 rounded-md bg-muted/40 px-3 py-2">
                          <dt className="text-xs text-muted-foreground">{change.label}</dt>
                          <dd className="mt-0.5 text-xs break-words">
                            {change.before === null ? (
                              <span className="font-medium text-foreground">{change.after}</span>
                            ) : (
                              <span className="flex flex-wrap items-center gap-1.5">
                                <span className="text-muted-foreground">{change.before}</span>
                                <span aria-hidden="true" className="text-muted-foreground">
                                  →
                                </span>
                                <span className="font-medium text-foreground">{change.after}</span>
                              </span>
                            )}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </SettingsSection>
  )
}
