import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SERVICE_REQUEST_STATUS_CONFIG, SERVICE_REQUEST_TYPE_LABELS } from '@/constants/service-request'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString, formatRelativeTime } from '@/lib/utils/date'
import { getGuestDisplayLabel, getTableTabLabel } from '@/lib/utils/order'
import {
  useStaffServiceRequestsQuery,
  useUpdateStaffServiceRequestStatusMutation,
} from '@/queries/use-service-requests'
import type { StaffServiceRequestType } from '@seatly/shared'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useState } from 'react'
import { toast } from 'sonner'

type StaffServiceRequestAction = 'ACKNOWLEDGED' | 'DONE' | 'CANCELLED'

export default function ServiceRequestQueue() {
  const requestsQuery = useStaffServiceRequestsQuery()
  const updateStatusMutation = useUpdateStaffServiceRequestStatusMutation()
  const [pendingAction, setPendingAction] = useState<{ requestId: string; status: StaffServiceRequestAction } | null>(
    null,
  )

  const requests = requestsQuery.data ?? []
  const pendingCount = requests.filter((request) => request.status === 'PENDING').length

  const handleUpdate = async (request: StaffServiceRequestType, status: StaffServiceRequestAction) => {
    if (pendingAction) return

    setPendingAction({ requestId: request.id, status })

    try {
      await updateStatusMutation.mutateAsync({ requestId: request.id, body: { status } })
      if (status === 'ACKNOWLEDGED') {
        toast.success('Đã nhận yêu cầu')
      } else if (status === 'DONE') {
        toast.success('Đã hoàn tất yêu cầu')
      } else {
        toast.success('Đã huỷ yêu cầu')
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void requestsQuery.refetch()
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 px-4 py-1">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            Yêu cầu từ khách
            {requests.length > 0 ? (
              <Badge variant={pendingCount > 0 ? 'warning' : 'neutral'} className="px-1.5 font-medium tabular-nums">
                {pendingCount > 0 ? `${pendingCount} chờ nhận` : `${requests.length} đang xử lý`}
              </Badge>
            ) : requestsQuery.isSuccess ? (
              <span className="text-xs font-normal text-muted-foreground">Không có yêu cầu</span>
            ) : null}
          </CardTitle>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label="Tải lại danh sách yêu cầu"
          disabled={requestsQuery.isFetching}
          onClick={() => void requestsQuery.refetch()}
        >
          <ArrowsClockwiseIcon className={cn('size-3.5', requestsQuery.isFetching && 'animate-spin')} />
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {requestsQuery.isLoading ? (
          <div className="divide-y divide-border/50" aria-hidden="true">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-start gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-44" />
                  </div>
                </div>
                <Skeleton className="h-9 w-20" />
              </div>
            ))}
          </div>
        ) : requestsQuery.isError ? (
          <div
            className="flex flex-col gap-2 px-4 py-3 text-xs text-destructive sm:flex-row sm:items-center sm:justify-between"
            role="alert"
          >
            <span className="flex items-start gap-2">
              <WarningCircleIcon className="mt-0.5 size-3.5 shrink-0" />
              <span>Không thể tải yêu cầu: {getApiErrorMessage(requestsQuery.error)}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 shrink-0 gap-1.5 rounded-lg px-3 text-xs"
              onClick={() => void requestsQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : requests.length === 0 ? null : (
          <div className="max-h-64 divide-y divide-border/50 overflow-y-auto border-t">
            {requests.map((request) => {
              const statusConfig = SERVICE_REQUEST_STATUS_CONFIG[request.status]
              const guestLabel = getGuestDisplayLabel(request.session.tableName, request.session.guestDisplayName)
              const isActing = pendingAction?.requestId === request.id

              return (
                <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
                      {request.type === 'CALL_STAFF' ? (
                        <BellIcon className="size-4" weight="regular" />
                      ) : (
                        <ReceiptIcon className="size-4" weight="regular" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold wrap-anywhere">
                          {request.tab
                            ? getTableTabLabel(request.session.tableName, request.tab.label)
                            : request.session.tableName}{' '}
                          · {SERVICE_REQUEST_TYPE_LABELS[request.type]}
                        </h3>
                        <Badge variant={statusConfig.badgeVariant} className="px-1.5 font-medium">
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        {guestLabel ? <span className="truncate">{guestLabel}</span> : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatRelativeTime(request.createdAt)}
                        {request.acknowledgedAt
                          ? ` · Nhận lúc ${formatDateTimeToTimeString(request.acknowledgedAt)}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="ml-auto flex flex-wrap items-center gap-2 [&_button]:min-h-11">
                    {request.status === 'PENDING' ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendingAction !== null}
                        onClick={() => void handleUpdate(request, 'ACKNOWLEDGED')}
                      >
                        {isActing && pendingAction?.status === 'ACKNOWLEDGED' ? (
                          <CircleNotchIcon className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircleIcon className="size-3.5" />
                        )}
                        Nhận
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={pendingAction !== null}
                          onClick={() => void handleUpdate(request, 'DONE')}
                        >
                          {isActing && pendingAction?.status === 'DONE' ? (
                            <CircleNotchIcon className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircleIcon className="size-3.5" />
                          )}
                          Hoàn tất
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={pendingAction !== null}
                          onClick={() => void handleUpdate(request, 'CANCELLED')}
                        >
                          {isActing && pendingAction?.status === 'CANCELLED' ? (
                            <CircleNotchIcon className="size-3.5 animate-spin" />
                          ) : (
                            <XIcon className="size-3.5" />
                          )}
                          Huỷ
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
