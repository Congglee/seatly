import Combobox from '@/components/combobox'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { useMoveOrderItemsMutation } from '@/queries/use-orders'
import { useStaffSessionQuery } from '@/queries/use-tables'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'

export interface MoveOrderItemsTarget {
  sessionId: string
  tableName: string
  sourceTabId: string
  sourceTabLabel: string
  description: string
  batchId?: string
  itemIds?: string[]
}

interface MoveOrderItemsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: MoveOrderItemsTarget | null
  onSuccess?: () => void
}

export default function MoveOrderItemsDialog({ open, onOpenChange, target, onSuccess }: MoveOrderItemsDialogProps) {
  const sessionQuery = useStaffSessionQuery(open ? (target?.sessionId ?? null) : null)
  const moveMutation = useMoveOrderItemsMutation()
  const [targetTabId, setTargetTabId] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const sourceTabId = target?.sourceTabId ?? ''
  const targetKey = `${target?.batchId ?? ''}:${target?.itemIds?.join(',') ?? ''}`

  useEffect(() => {
    if (!open) return

    setTargetTabId('')
    setErrorMessage(null)
  }, [open, sourceTabId, targetKey])

  const targetTabs = useMemo(
    () => (sessionQuery.data?.tabs ?? []).filter((tab) => tab.status === 'OPEN' && tab.id !== sourceTabId),
    [sessionQuery.data?.tabs, sourceTabId],
  )
  const options = targetTabs.map((tab) => ({
    label: `${tab.label} · ${tab.unpaidItemCount > 0 ? `${tab.unpaidItemCount} món` : 'chưa có món'}`,
    value: tab.id,
  }))
  const selectedTarget = targetTabs.find((tab) => tab.id === targetTabId) ?? null
  const isBusy = moveMutation.isPending

  if (!target) return null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isBusy) return

    if (!targetTabId) {
      setErrorMessage('Vui lòng chọn nhóm đích.')
      return
    }

    setErrorMessage(null)

    try {
      const result = await moveMutation.mutateAsync({
        sourceTabId: target.sourceTabId,
        body: target.batchId
          ? { targetTabId, batchId: target.batchId }
          : { targetTabId, itemIds: target.itemIds ?? [] },
      })
      toast.success(`Đã chuyển ${result.movedCount} món sang ${selectedTarget?.label ?? 'nhóm đích'}`)
      onSuccess?.()
      onOpenChange(false)
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
      void sessionQuery.refetch()
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => (!isBusy ? onOpenChange(nextOpen) : undefined)}>
      <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-lg">
        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
          <DialogHeader className="text-left">
            <DialogTitle>Chuyển món sang nhóm khác</DialogTitle>
            <DialogDescription className="leading-relaxed">
              Chuyển {target.description} từ {target.sourceTabLabel} ({target.tableName}) sang nhóm đích. Hóa đơn và QR
              của cả hai nhóm sẽ được cập nhật; giao dịch chuyển khoản đang chờ (nếu có) sẽ chuyển sang đối soát.
            </DialogDescription>
          </DialogHeader>

          {sessionQuery.isLoading ? (
            <div className="space-y-2" aria-hidden="true">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : sessionQuery.isError ? (
            <Alert variant="destructive">
              <WarningCircleIcon />
              <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                <span>Không thể tải danh sách nhóm: {getApiErrorMessage(sessionQuery.error)}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-11"
                  onClick={() => void sessionQuery.refetch()}
                >
                  Thử lại
                </Button>
              </AlertDescription>
            </Alert>
          ) : targetTabs.length === 0 ? (
            <Alert>
              <WarningCircleIcon />
              <AlertDescription>
                Bàn này chưa có nhóm đang mở khác để nhận món. Hãy tạo nhóm mới trước khi chuyển món.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="move-items-target-tab">Nhóm đích</Label>
              <Combobox
                id="move-items-target-tab"
                value={targetTabId}
                options={options}
                onChange={(value) => {
                  setTargetTabId(value)
                  setErrorMessage(null)
                }}
                placeholder="Chọn nhóm đang mở"
                emptyText="Không có nhóm đích khả dụng"
                disabled={isBusy}
                hasSearchCombobox
                searchPlaceholder="Tìm nhóm..."
              />
              <p className="text-xs text-muted-foreground">
                Chỉ các nhóm đang mở trong cùng phiên bàn mới nhận được món.
              </p>
            </div>
          )}

          {errorMessage ? (
            <Alert variant="destructive">
              <WarningCircleIcon />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Huỷ
            </Button>
            <Button
              type="submit"
              className="h-11"
              disabled={isBusy || sessionQuery.isLoading || Boolean(sessionQuery.isError) || targetTabs.length === 0}
            >
              {isBusy ? <CircleNotchIcon className="size-4 animate-spin" /> : null}
              Xác nhận chuyển
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
