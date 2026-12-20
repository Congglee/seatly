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
import type { OrderItemType } from '@seatly/shared'
import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

interface CancelOrderItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: Pick<OrderItemType, 'id' | 'nameSnapshot' | 'quantity'> | null
  contextLabel: string
  onSubmit: (note: string) => Promise<void>
}

export default function CancelOrderItemDialog({
  open,
  onOpenChange,
  item,
  contextLabel,
  onSubmit,
}: CancelOrderItemDialogProps) {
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

    if (isSubmitting) return

    const trimmedNote = note.trim()

    if (!trimmedNote) {
      setErrorMessage('Vui lòng nhập lý do huỷ món.')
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
            <DialogTitle>Huỷ món</DialogTitle>
            <DialogDescription>
              {contextLabel} · {item.nameSnapshot} x{item.quantity}. Món đã được bếp nhận sẽ ghi nhận huỷ có lý do trong
              lịch sử.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="staff-cancel-note">Lý do huỷ</Label>
            <Textarea
              id="staff-cancel-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Ví dụ: khách đổi ý, nhập nhầm món..."
              maxLength={200}
              rows={3}
              className="resize-none"
              autoFocus
            />
            <div className="flex items-center justify-between gap-2">
              {errorMessage ? (
                <p className="text-xs font-medium text-destructive" role="alert">
                  {errorMessage}
                </p>
              ) : (
                <span className="text-xs text-muted-foreground">Bắt buộc nhập lý do để lưu lịch sử món.</span>
              )}
              <span className="text-[11px] text-muted-foreground tabular-nums">{note.length}/200</span>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Quay lại
            </Button>
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : null}
              Huỷ món
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
