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
import { useOrderRealtime } from '@/hooks/use-order-realtime'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import {
  paymentReviewQueryKeys,
  usePaymentReviewsQuery,
  useResolvePaymentReviewMutation,
} from '@/queries/use-payment-reviews'
import type { PaymentReviewItemType } from '@seatly/shared'
import { useQueryClient } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, ShieldAlert } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

type ReviewAction = 'APPLY' | 'DISMISS'

interface ResolveTarget {
  item: PaymentReviewItemType
  action: ReviewAction
}

export default function PaymentReviewList() {
  const queryClient = useQueryClient()
  const reviewsQuery = usePaymentReviewsQuery()
  const resolveMutation = useResolvePaymentReviewMutation()
  const [target, setTarget] = useState<ResolveTarget | null>(null)
  const [reason, setReason] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const items = useMemo(() => reviewsQuery.data?.pages.flatMap((page) => page.items) ?? [], [reviewsQuery.data?.pages])

  useOrderRealtime({
    mode: 'staff',
    onEvent: (event) => {
      if (
        event.type === 'payment.review.changed' ||
        event.type === 'payment.settlement.changed' ||
        event.type === 'payment.confirmed' ||
        event.type === 'session.closed'
      ) {
        void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
      }

      if (event.type === 'payment.review.changed') {
        toast.info('Có giao dịch thanh toán cần chủ quán kiểm tra')
      }
    },
    onConnect: () => {
      void queryClient.invalidateQueries({ queryKey: paymentReviewQueryKeys.root })
    },
    onTerminalTokenError: (error) => {
      toast.error(getApiErrorMessage(error))
    },
  })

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
          ? 'Đã ghi nhận thanh toán và đóng phiên'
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
        <AlertCircle />
        <AlertTitle>Không thể tải danh sách giao dịch cần đối soát</AlertTitle>
        <AlertDescription>{getApiErrorMessage(reviewsQuery.error)}</AlertDescription>
        <div className="col-start-2 mt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 rounded-lg px-2.5 text-xs"
            onClick={() => void reviewsQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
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
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Chỉ chủ quán xử lý các giao dịch bất thường tại đây. Mọi thao tác đều được ghi nhận người xử lý, thời điểm
              và lý do; hệ thống không tự hoàn tiền hoặc mở lại phiên đã đóng.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 shrink-0 gap-1.5 rounded-lg px-2.5 text-xs"
            disabled={reviewsQuery.isFetching}
            onClick={() => void reviewsQuery.refetch()}
          >
            <RefreshCw className={`size-3.5 ${reviewsQuery.isFetching ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/10 px-6 py-12 text-center">
            <CheckCircle2 className="size-7 text-emerald-600 dark:text-emerald-400" />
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
              disabled={reviewsQuery.isFetchingNextPage}
              onClick={() => void reviewsQuery.fetchNextPage()}
            >
              {reviewsQuery.isFetchingNextPage ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RefreshCw className="size-4" />
              )}
              Tải thêm giao dịch
            </Button>
          </div>
        ) : null}
      </div>

      <Dialog open={target !== null} onOpenChange={(open) => (!open ? closeResolveDialog() : undefined)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
          <form onSubmit={(event) => void handleResolve(event)}>
            <DialogHeader className="pr-6 text-left">
              <DialogTitle>
                {target?.action === 'APPLY' ? 'Ghi nhận đã thu tiền' : 'Kết thúc kiểm tra giao dịch'}
              </DialogTitle>
              <DialogDescription className="space-y-1 text-xs leading-relaxed">
                {target?.action === 'APPLY' ? (
                  <>
                    <span className="block">
                      Ghi nhận số tiền khách đã chuyển làm khoản thanh toán của phiên và đóng phiên. Nếu số tiền lệch
                      với hóa đơn hiện tại, lý do bên dưới cũng được lưu làm lý do đối soát.
                    </span>
                    <span className="block">
                      Giao dịch này sẽ không còn trong danh sách chờ. Hệ thống không hoàn tiền thừa.
                    </span>
                  </>
                ) : (
                  <span className="block">
                    Đánh dấu đã kiểm tra xong và không ghi nhận khoản tiền này vào doanh thu. Phiên (nếu còn mở) vẫn
                    tiếp tục phục vụ bình thường.
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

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
                    ? 'Ví dụ: khách chuyển thiếu 10.000đ, đã thu bù bằng tiền mặt...'
                    : 'Ví dụ: giao dịch trùng với khoản đã xác nhận trước đó...'
                }
                maxLength={200}
                rows={3}
                disabled={resolveMutation.isPending}
                className="resize-none"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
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
              <Button type="button" variant="outline" onClick={closeResolveDialog} disabled={resolveMutation.isPending}>
                Quay lại
              </Button>
              <Button type="submit" disabled={resolveMutation.isPending || reason.trim().length === 0}>
                {resolveMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : target?.action === 'APPLY' ? (
                  <CheckCircle2 className="size-4" />
                ) : (
                  <ShieldAlert className="size-4" />
                )}
                {target?.action === 'APPLY' ? 'Xác nhận đã thu & đóng phiên' : 'Xác nhận kết thúc kiểm tra'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
