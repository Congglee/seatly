import PaymentReviewCard from '@/app/manage/payment-reviews/_components/payment-review-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDateTimeToShortLocaleString } from '@/lib/utils/date'
import { formatLedgerAmount } from '@/lib/utils/reconciliation'
import {
  paymentReviewQueryKeys,
  usePaymentReviewsQuery,
  useResolvePaymentReviewMutation,
} from '@/queries/use-payment-reviews'
import type { PaymentReviewItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { reconciliationQueryKeys } from '@/queries/use-reconciliation'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ShieldWarningIcon } from '@phosphor-icons/react/dist/csr/ShieldWarning'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

type ReviewAction = 'APPLY' | 'DISMISS'

interface ResolveTarget {
  item: PaymentReviewItemType
  action: ReviewAction
}

interface PaymentReviewListProps {
  focusReviewId?: string | null
}

export default function PaymentReviewList({ focusReviewId = null }: PaymentReviewListProps) {
  const queryClient = useQueryClient()
  const reviewsQuery = usePaymentReviewsQuery()
  const resolveMutation = useResolvePaymentReviewMutation()
  const [target, setTarget] = useState<ResolveTarget | null>(null)
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const items = useMemo(() => reviewsQuery.data?.pages.flatMap((page) => page.items) ?? [], [reviewsQuery.data?.pages])
  const focusedItemFound = focusReviewId ? items.some((item) => item.id === focusReviewId) : false

  useEffect(() => {
    if (!focusReviewId || reviewsQuery.isLoading || !focusedItemFound) return

    document.getElementById(`payment-review-${focusReviewId}`)?.scrollIntoView({ block: 'center' })
  }, [focusReviewId, focusedItemFound, reviewsQuery.isLoading])

  const targetItem = target?.item ?? null
  const targetReceivedVnd = targetItem ? formatLedgerAmount(targetItem.amountVnd) : null
  const targetReceivedLabel = targetItem
    ? targetReceivedVnd !== null
      ? formatCurrency(targetReceivedVnd)
      : `${targetItem.amountVnd} ₫`
    : '—'
  const targetBillDueVnd = targetItem?.billAmountDueVnd ?? null
  const targetBillDueLabel = targetItem
    ? targetBillDueVnd !== null
      ? formatCurrency(targetBillDueVnd)
      : 'Chưa rõ'
    : '—'
  const targetDifferenceVnd =
    targetReceivedVnd !== null && targetBillDueVnd !== null ? targetReceivedVnd - targetBillDueVnd : null
  const targetDifferenceLabel = targetItem
    ? targetDifferenceVnd === null
      ? 'Chưa rõ'
      : targetDifferenceVnd === 0
        ? 'Khớp hóa đơn'
        : targetDifferenceVnd > 0
          ? `Thừa ${formatCurrency(targetDifferenceVnd)}`
          : `Thiếu ${formatCurrency(Math.abs(targetDifferenceVnd))}`
    : '—'

  const openResolveDialog = (item: PaymentReviewItemType, action: ReviewAction) => {
    setTarget({ item, action })
    setReason('')
    setFormError(null)
  }

  const closeResolveDialog = () => {
    if (resolveMutation.isPending) return

    setTarget(null)
    setReason('')
    setFormError(null)
  }

  const handleResolve = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!target || resolveMutation.isPending) return

    const trimmedReason = reason.trim()

    if (!trimmedReason) {
      setFormError('Vui lòng nhập lý do xử lý giao dịch.')

      return
    }

    setFormError(null)

    try {
      await resolveMutation.mutateAsync({
        reviewId: target.item.id,
        body: {
          action: target.action,
          reason: trimmedReason,
          ...(target.action === 'APPLY' && target.item.billVersion ? { billVersion: target.item.billVersion } : {}),
        },
      })
      toast.success(
        target.action === 'APPLY'
          ? 'Đã ghi nhận thanh toán và đóng nhóm'
          : 'Đã kết thúc kiểm tra giao dịch, không ghi nhận doanh thu',
      )
      setTarget(null)
      setReason('')
    } catch (error) {
      const message = getApiErrorMessage(error)
      setFormError(message)
      toast.error(message)
      void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
    }
  }

  if (reviewsQuery.isLoading) {
    return (
      <div className="space-y-4" aria-hidden="true">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    )
  }

  if (reviewsQuery.isError) {
    return (
      <Alert variant="destructive">
        <WarningCircleIcon />
        <AlertTitle>Không thể tải danh sách giao dịch cần đối soát</AlertTitle>
        <AlertDescription>{getApiErrorMessage(reviewsQuery.error)}</AlertDescription>
        <div className="col-start-2 mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 gap-1.5 rounded-lg px-3 text-xs"
            onClick={() => void reviewsQuery.refetch()}
          >
            <ArrowsClockwiseIcon className="size-3.5" />
            Thử lại
          </Button>
        </div>
      </Alert>
    )
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-4 py-3">
          <div className="flex min-w-48 flex-1 items-start gap-2.5">
            <ShieldWarningIcon className="mt-0.5 size-4 shrink-0 text-status-danger" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tất cả giao dịch đang chờ chủ quán kiểm tra, không giới hạn ngày. Hệ thống lưu người xử lý, thời điểm và
              lý do. Thao tác này không tự hoàn tiền hay mở lại nhóm hoặc phiên đã đóng.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 shrink-0 gap-1.5 rounded-lg px-3"
            disabled={reviewsQuery.isFetching}
            onClick={() => {
              void reviewsQuery.refetch()
              void queryClient.invalidateQueries({ queryKey: reconciliationQueryKeys.root })
            }}
          >
            <ArrowsClockwiseIcon className={`size-3.5 ${reviewsQuery.isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        </div>

        {focusReviewId && !focusedItemFound ? (
          <p className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
            Không tìm thấy giao dịch cần xử lý đã chọn trong danh sách đã tải. Giao dịch có thể đã được xử lý.
          </p>
        ) : null}

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/10 px-6 py-12 text-center">
            <CheckCircleIcon className="size-7 text-status-success" />
            <p className="text-sm font-semibold text-foreground">Không có giao dịch cần đối soát</p>
            <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
              Các giao dịch chuyển khoản khớp điều kiện đã được tự động xử lý. Giao dịch bất thường mới sẽ xuất hiện tại
              đây cùng thông báo trực tiếp.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <PaymentReviewCard
              key={item.id}
              item={item}
              highlighted={focusReviewId === item.id}
              disabled={resolveMutation.isPending}
              onResolve={openResolveDialog}
            />
          ))
        )}

        {reviewsQuery.hasNextPage ? (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={reviewsQuery.isFetchingNextPage}
              onClick={() => void reviewsQuery.fetchNextPage()}
            >
              {reviewsQuery.isFetchingNextPage ? (
                <CircleNotchIcon className="size-4 animate-spin" />
              ) : (
                <ArrowsClockwiseIcon className="size-4" />
              )}
              Tải thêm giao dịch
            </Button>
          </div>
        ) : null}
      </div>

      <Dialog open={target !== null} onOpenChange={(open) => (!open ? closeResolveDialog() : undefined)}>
        <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-lg">
          <form onSubmit={(event) => void handleResolve(event)}>
            <DialogHeader className="pr-6 text-left">
              <DialogTitle>
                {target?.action === 'APPLY' ? 'Ghi nhận đã nhận tiền' : 'Kết thúc kiểm tra giao dịch'}
              </DialogTitle>
              <DialogDescription className="space-y-1 text-xs leading-relaxed">
                {target?.action === 'APPLY' ? (
                  <>
                    <span className="block">
                      Ghi nhận số tiền khách đã chuyển là khoản đã nhận của nhóm và đóng nhóm. Nếu số tiền lệch với hóa
                      đơn hiện tại, lý do bên dưới cũng được lưu làm lý do đối soát.
                    </span>
                    <span className="block">
                      Giao dịch này sẽ không còn trong danh sách chờ. Hệ thống không hoàn tiền thừa.
                    </span>
                  </>
                ) : (
                  <span className="block">
                    Đánh dấu đã kiểm tra xong và không ghi nhận khoản tiền này vào doanh thu. Nhóm (nếu còn mở) vẫn tiếp
                    tục phục vụ bình thường.
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

            {targetItem ? (
              <div className="mt-4 rounded-lg border border-border/70 bg-muted/15 p-3">
                <dl className="grid gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Bàn &amp; nhóm</dt>
                    <dd className="font-medium break-words text-foreground">
                      {targetItem.tableName || 'Chưa rõ bàn'}
                      {targetItem.tabLabel ? ` · ${targetItem.tabLabel}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Tiền khách chuyển</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{targetReceivedLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Phải thu theo hóa đơn</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{targetBillDueLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Chênh lệch</dt>
                    <dd className="font-medium text-foreground">{targetDifferenceLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Thời điểm nhận</dt>
                    <dd className="text-foreground">{formatDateTimeToShortLocaleString(targetItem.receivedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Thời điểm giao dịch</dt>
                    <dd className="text-foreground">{formatDateTimeToShortLocaleString(targetItem.occurredAt)}</dd>
                  </div>
                  {targetItem.transferCode ? (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">Mã tham chiếu</dt>
                      <dd className="font-mono break-all text-foreground">{targetItem.transferCode}</dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : null}

            <div className="mt-4 space-y-2">
              <Label htmlFor="payment-review-reason">
                Lý do xử lý <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="payment-review-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={
                  target?.action === 'APPLY'
                    ? 'Ví dụ: khách chuyển thiếu 10.000đ, đã nhận bù bằng tiền mặt...'
                    : 'Ví dụ: giao dịch trùng với khoản đã xác nhận trước đó...'
                }
                maxLength={200}
                rows={3}
                disabled={resolveMutation.isPending}
                className="resize-none"
              />
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>Bắt buộc nhập lý do để lưu nhật ký đối soát.</span>
                <span className="tabular-nums">{reason.length}/200</span>
              </div>
            </div>

            {formError ? (
              <p className="mt-3 text-xs font-medium text-destructive" role="alert">
                {formError}
              </p>
            ) : null}

            <DialogFooter className="mt-4 gap-2 sm:gap-2">
              <Button
                type="button"
                variant="outline"
                className="h-auto min-h-11 py-2 whitespace-normal"
                onClick={closeResolveDialog}
                disabled={resolveMutation.isPending}
              >
                Quay lại
              </Button>
              <Button
                type="submit"
                className="h-auto min-h-11 py-2 whitespace-normal"
                disabled={resolveMutation.isPending || reason.trim().length === 0}
              >
                {resolveMutation.isPending ? (
                  <CircleNotchIcon className="size-4 animate-spin" />
                ) : target?.action === 'APPLY' ? (
                  <CheckCircleIcon className="size-4" />
                ) : (
                  <ShieldWarningIcon className="size-4" />
                )}
                {target?.action === 'APPLY' ? 'Xác nhận đã nhận & đóng nhóm' : 'Xác nhận kết thúc kiểm tra'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
