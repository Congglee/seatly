import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import type { OrderItemType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { useEffect, useRef, useState } from 'react'

interface CancelOrderItemFormProps {
  item: Pick<OrderItemType, 'id' | 'nameSnapshot' | 'quantity'>
  onSubmit: (note: string) => Promise<void>
  onBack: () => void
  onSuccess: () => void
}

export function CancelOrderItemForm({ item, onSubmit, onBack, onSuccess }: CancelOrderItemFormProps) {
  const [note, setNote] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submittingRef = useRef(false)

  useEffect(() => {
    setNote('')
    setErrorMessage(null)
    setIsSubmitting(false)
    submittingRef.current = false
  }, [item.id])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (isSubmitting || submittingRef.current) return

    const trimmedNote = note.trim()

    if (!trimmedNote) {
      setErrorMessage('Vui lòng nhập lý do huỷ món.')
      return
    }

    submittingRef.current = true
    setErrorMessage(null)
    setIsSubmitting(true)

    try {
      await onSubmit(trimmedNote)
      onSuccess()
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error))
    } finally {
      submittingRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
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
          <span className="text-xs text-muted-foreground tabular-nums">{note.length}/200</span>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11" onClick={onBack} disabled={isSubmitting}>
          Quay lại
        </Button>
        <Button type="submit" variant="destructive" className="h-11" disabled={isSubmitting}>
          {isSubmitting ? <CircleNotchIcon className="size-4 animate-spin" /> : null}
          Huỷ món
        </Button>
      </div>
    </form>
  )
}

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
  if (!item) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>Huỷ món</DialogTitle>
          <DialogDescription>
            {contextLabel} · {item.nameSnapshot} ×{item.quantity}. Món đã được bếp nhận sẽ ghi nhận huỷ có lý do trong
            lịch sử.
          </DialogDescription>
        </DialogHeader>
        <CancelOrderItemForm
          item={item}
          onSubmit={onSubmit}
          onBack={() => onOpenChange(false)}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
