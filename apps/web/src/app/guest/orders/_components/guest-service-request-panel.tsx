import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SERVICE_REQUEST_STATUS_CONFIG, SERVICE_REQUEST_TYPE_LABELS } from '@/constants/service-request'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { formatDateTimeToTimeString, formatRelativeTime } from '@/lib/utils/date'
import {
  useCancelGuestServiceRequestMutation,
  useCreateGuestServiceRequestMutation,
  useGuestServiceRequestsQuery,
} from '@/queries/use-service-requests'
import type { ServiceRequestEntityType, ServiceRequestType } from '@seatly/shared'
import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ReceiptIcon } from '@phosphor-icons/react/dist/csr/Receipt'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useState } from 'react'
import { toast } from 'sonner'

interface GuestServiceRequestPanelProps {
  paymentReceived?: boolean
}

export default function GuestServiceRequestPanel({ paymentReceived = false }: GuestServiceRequestPanelProps) {
  const requestsQuery = useGuestServiceRequestsQuery()
  const createMutation = useCreateGuestServiceRequestMutation()
  const cancelMutation = useCancelGuestServiceRequestMutation()
  const [pendingType, setPendingType] = useState<ServiceRequestType | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  const requests = requestsQuery.data ?? []
  const activeRequests = requests.filter((request) => request.status === 'PENDING' || request.status === 'ACKNOWLEDGED')
  const recentClosed = requests
    .filter((request) => request.status === 'DONE' || request.status === 'CANCELLED')
    .slice(0, 2)
  const visibleRequests = [...activeRequests, ...recentClosed].slice(0, 4)
  const activeByType = new Map(activeRequests.map((request) => [request.type, request]))

  const handleCreate = async (type: ServiceRequestType) => {
    if (pendingType) return
    if (paymentReceived && type === 'REQUEST_BILL') return

    setPendingType(type)

    try {
      await createMutation.mutateAsync({ type })
      toast.success(type === 'CALL_STAFF' ? 'Đã gửi yêu cầu gọi nhân viên' : 'Đã gửi yêu cầu thanh toán')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void requestsQuery.refetch()
    } finally {
      setPendingType(null)
    }
  }

  const handleCancel = async (request: ServiceRequestEntityType) => {
    if (cancellingId) return

    setCancellingId(request.id)

    try {
      await cancelMutation.mutateAsync(request.id)
      toast.success('Đã huỷ yêu cầu')
    } catch (error) {
      toast.error(getApiErrorMessage(error))
      void requestsQuery.refetch()
    } finally {
      setCancellingId(null)
    }
  }

  const callStaffRequest = activeByType.get('CALL_STAFF')
  const requestBillRequest = activeByType.get('REQUEST_BILL')

  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-3">
      <Card>
        <CardContent className="p-3.5">
          <p className="text-sm font-semibold text-foreground">Hỗ trợ tại bàn</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {paymentReceived
              ? 'Gọi nhân viên khi cần hỗ trợ.'
              : 'Gọi nhân viên cho cả bàn hoặc yêu cầu thanh toán cho nhóm của bạn.'}
          </p>

          <div className={cn('mt-3 grid grid-cols-1 gap-2', !paymentReceived && 'min-[360px]:grid-cols-2')}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold"
              disabled={Boolean(callStaffRequest) || pendingType !== null}
              onClick={() => void handleCreate('CALL_STAFF')}
            >
              {pendingType === 'CALL_STAFF' ? (
                <CircleNotchIcon className="size-3.5 animate-spin" />
              ) : (
                <BellIcon className="size-3.5" weight="regular" />
              )}
              {callStaffRequest ? 'Đang gọi nhân viên' : 'Gọi nhân viên'}
            </Button>
            {!paymentReceived ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-11 justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold"
                disabled={Boolean(requestBillRequest) || pendingType !== null}
                onClick={() => void handleCreate('REQUEST_BILL')}
              >
                {pendingType === 'REQUEST_BILL' ? (
                  <CircleNotchIcon className="size-3.5 animate-spin" />
                ) : (
                  <ReceiptIcon className="size-3.5" weight="regular" />
                )}
                {requestBillRequest ? 'Đang chờ thanh toán' : 'Yêu cầu thanh toán'}
              </Button>
            ) : null}
          </div>

          {requestsQuery.isLoading ? (
            <div className="mt-3 space-y-2 border-t border-border/50 pt-3" aria-hidden="true">
              <div className="flex items-center justify-between gap-3 py-0.5">
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-7 w-14" />
              </div>
            </div>
          ) : null}

          {!requestsQuery.isLoading && requestsQuery.isError ? (
            <div
              className="mt-3 flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-xs text-destructive"
              role="alert"
            >
              <span>{getApiErrorMessage(requestsQuery.error)}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 shrink-0 gap-1.5 rounded-lg px-2.5 text-xs"
                onClick={() => void requestsQuery.refetch()}
              >
                Thử lại
              </Button>
            </div>
          ) : null}

          {!requestsQuery.isLoading && !requestsQuery.isError && visibleRequests.length > 0 ? (
            <div className="mt-3 divide-y divide-border/50 border-t border-border/50" aria-live="polite">
              {visibleRequests.map((request) => {
                const statusConfig = SERVICE_REQUEST_STATUS_CONFIG[request.status]
                const isClosed = request.status === 'DONE' || request.status === 'CANCELLED'

                return (
                  <div
                    key={request.id}
                    className={cn('flex items-center justify-between gap-2 py-2.5 last:pb-0', isClosed && 'opacity-75')}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-foreground">
                          {SERVICE_REQUEST_TYPE_LABELS[request.type]}
                        </span>
                        <Badge variant={statusConfig.badgeVariant} className="px-1.5 font-medium">
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatRelativeTime(request.createdAt)}
                        {request.acknowledgedAt
                          ? ` · Nhận lúc ${formatDateTimeToTimeString(request.acknowledgedAt)}`
                          : ''}
                      </p>
                    </div>
                    {request.status === 'PENDING' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-11 shrink-0 gap-1 rounded-lg px-2 text-xs text-muted-foreground"
                        disabled={cancellingId === request.id}
                        onClick={() => void handleCancel(request)}
                      >
                        {cancellingId === request.id ? (
                          <CircleNotchIcon className="size-3 animate-spin" />
                        ) : (
                          <XIcon className="size-3" />
                        )}
                        Huỷ
                      </Button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
