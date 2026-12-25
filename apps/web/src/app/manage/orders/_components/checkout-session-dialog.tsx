import CheckoutSessionPanel from '@/app/manage/orders/_components/checkout-session-panel'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface CheckoutSessionDialogProps {
  open: boolean
  sessionId: string | null
  onOpenChange: (open: boolean) => void
}

export default function CheckoutSessionDialog({ open, sessionId, onOpenChange }: CheckoutSessionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle>Thanh toán &amp; đóng phiên</DialogTitle>
          <DialogDescription>
            Kiểm tra món, phương thức và số tiền thực nhận trước khi xác nhận thanh toán.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <CheckoutSessionPanel sessionId={sessionId} onClose={() => onOpenChange(false)} closeLabel="Đóng" />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
