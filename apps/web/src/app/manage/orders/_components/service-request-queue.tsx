import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SERVICE_REQUEST_STATUS_CONFIG, SERVICE_REQUEST_TYPE_LABELS } from '@/constants/service-request'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString, formatRelativeTime } from '@/lib/utils/date'
import { getGuestDisplayLabel } from '@/lib/utils/order'
import {
  useStaffServiceRequestsQuery,
  useUpdateStaffServiceRequestStatusMutation,
} from '@/queries/use-service-requests'
import type { StaffServiceRequestType } from '@seatly/shared'
import { AlertCircle, Bell, CheckCircle2, Loader2, Receipt, RefreshCw, X } from 'lucide-react'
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
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 border-b border-border/60 bg-muted/20 px-4 py-3">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            Yêu cầu từ khách
            {requests.length > 0 ? (
              <Badge
                variant="outline"
                className="border-border/70 bg-background/60 px-1.5 font-medium text-muted-foreground tabular-nums"
              >
                {pendingCount > 0 ? `${pendingCount} chờ nhận` : `${requests.length} đang xử lý`}
              </Badge>
            ) : null}
          </CardTitle>
          <CardDescription className="text-xs">
            Yêu cầu gọi nhân viên và thanh toán từ khách đang chờ xử lý.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Tải lại danh sách yêu cầu"
          disabled={requestsQuery.isFetching}
          onClick={() => void requestsQuery.refetch()}
        >
          <RefreshCw className={cn('size-3.5', requestsQuery.isFetching && 'animate-spin')} />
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
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <span>Không thể tải yêu cầu: {getApiErrorMessage(requestsQuery.error)}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 rounded-lg px-2.5 text-xs"
              onClick={() => void requestsQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : requests.length === 0 ? (
          <p className="px-4 py-5 text-center text-xs text-muted-foreground">
            Khi khách gọi nhân viên hoặc yêu cầu thanh toán, yêu cầu sẽ xuất hiện tại đây.
          </p>
        ) : (
          <div className="divide-y divide-border/50">
            {requests.map((request) => {
              const statusConfig = SERVICE_REQUEST_STATUS_CONFIG[request.status]
              const guestLabel = getGuestDisplayLabel(request.session.tableName, request.session.guestDisplayName)
              const isActing = pendingAction?.requestId === request.id

              return (
                <div
                  key={request.id}
                  className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/50 text-muted-foreground">
                      {request.type === 'CALL_STAFF' ? (
                        <Bell className="size-4" strokeWidth={1.75} />
                      ) : (
                        <Receipt className="size-4" strokeWidth={1.75} />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-foreground">
                          {SERVICE_REQUEST_TYPE_LABELS[request.type]}
                        </h3>
                        <Badge variant="outline" className={cn('px-1.5 font-medium', statusConfig.badgeClassName)}>
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="px-2 font-semibold">
                          {request.session.tableName}
                        </Badge>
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
                  <div className="flex shrink-0 items-center gap-2 sm:pl-3">
                    {request.status === 'PENDING' ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={pendingAction !== null}
                        onClick={() => void handleUpdate(request, 'ACKNOWLEDGED')}
                      >
                        {isActing && pendingAction?.status === 'ACKNOWLEDGED' ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-3.5" />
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
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-3.5" />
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
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <X className="size-3.5" />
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
