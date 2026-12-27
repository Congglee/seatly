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
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { getTableTabLabel } from '@/lib/utils/order'
import type { KitchenTabQueueItemType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { useEffect, useState } from 'react'

interface RejectOrderItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: KitchenTabQueueItemType | null
  disabled?: boolean
  onSubmit: (note: string) => Promise<void>
}

export default function RejectOrderItemDialog({
  open,
  onOpenChange,
  item,
  disabled = false,
  onSubmit,
}: RejectOrderItemDialogProps) {
  const [note, setNote] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return

    setNote('')
    setErrorMessage(null)
    setIsSubmitting(false)
  }, [item?.id, open])

  if (!item) return null

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isSubmitting || disabled) return

    const trimmedNote = note.trim()

    if (!trimmedNote) {
      setErrorMessage('Vui lòng nhập lý do từ chối món.')
      return
    }

    setErrorMessage(null)
    setIsSubmitting(true)

    try {
      await onSubmit(trimmedNote)
      onOpenChange(false)
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <DialogHeader className="text-left">
            <DialogTitle>Từ chối món</DialogTitle>
            <DialogDescription>
              {getTableTabLabel(item.session.tableName, item.tab.label)} · {item.nameSnapshot} x{item.quantity}. Bếp chỉ
              từ chối được khi món chưa bắt đầu chế biến.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="kitchen-reject-note">Lý do từ chối</Label>
            <Textarea
              id="kitchen-reject-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ví dụ: hết nguyên liệu, tạm ngưng món..."
              maxLength={200}
              rows={3}
              className="resize-none"
              disabled={disabled}
              autoFocus
            />
            <div className="flex items-center justify-between gap-2">
              {errorMessage ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {errorMessage}
                </p>
              ) : disabled ? (
                <span className="text-xs text-muted-foreground">
                  Đang đồng bộ lại hàng đợi, vui lòng chờ trước khi thao tác tiếp.
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">Bắt buộc nhập lý do để báo lại cho nhân viên.</span>
              )}
              <span className="text-xs text-muted-foreground tabular-nums">{note.length}/200</span>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Quay lại
            </Button>
            <Button type="submit" variant="destructive" disabled={isSubmitting || disabled}>
              {isSubmitting ? <CircleNotchIcon className="size-4 animate-spin" /> : null}
              Từ chối món
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
