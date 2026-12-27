import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import type { OrderItemType } from '@seatly/shared'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { useEffect, useRef, useState } from 'react'

export type CancelOrderItemTarget = Pick<OrderItemType, 'id' | 'nameSnapshot' | 'quantity'> & { contextLabel: string }

interface CancelOrderItemFormProps {
  itemKey: string
  submitLabel?: string
  onSubmit: (note: string) => Promise<void>
  onBack: () => void
  onSuccess: () => void
}

export function CancelOrderItemForm({
  itemKey,
  submitLabel = 'Huỷ món',
  onSubmit,
  onBack,
  onSuccess,
}: CancelOrderItemFormProps) {
  const [note, setNote] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submittingRef = useRef(false)

  useEffect(() => {
    setNote('')
    setErrorMessage(null)
    setIsSubmitting(false)
    submittingRef.current = false
  }, [itemKey])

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
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}

interface CancelOrderItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: CancelOrderItemTarget[] | null
  onSubmit: (note: string) => Promise<void>
}

export default function CancelOrderItemDialog({ open, onOpenChange, items, onSubmit }: CancelOrderItemDialogProps) {
  if (!items || items.length === 0) return null

  const isBulk = items.length > 1
  const singleItem = items[0]
  const itemKey = items.map((item) => item.id).join(':')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader className="text-left">
          <DialogTitle>{isBulk ? `Huỷ ${items.length} món đã chọn` : 'Huỷ món'}</DialogTitle>
          <DialogDescription>
            {isBulk
              ? 'Kiểm tra bàn và nhóm trước khi nhập lý do huỷ chung.'
              : `${singleItem.contextLabel} · ${singleItem.nameSnapshot} ×${singleItem.quantity}. Món đã được bếp nhận sẽ ghi nhận huỷ có lý do trong lịch sử.`}
          </DialogDescription>
        </DialogHeader>
        {isBulk && (
          <ul className="max-h-[32dvh] divide-y overflow-y-auto text-sm" aria-label="Món sẽ huỷ">
            {items.map((item) => (
              <li key={item.id} className="py-2 wrap-anywhere">
                <p className="text-xs text-muted-foreground">{item.contextLabel}</p>
                <p className="font-medium">
                  {item.nameSnapshot} ×{item.quantity}
                </p>
              </li>
            ))}
          </ul>
        )}
        <CancelOrderItemForm
          itemKey={itemKey}
          submitLabel={isBulk ? `Huỷ ${items.length} món` : 'Huỷ món'}
          onSubmit={onSubmit}
          onBack={() => onOpenChange(false)}
          onSuccess={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  )
}
