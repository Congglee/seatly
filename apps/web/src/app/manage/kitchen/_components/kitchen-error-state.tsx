import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { WarningCircleIcon } from '@phosphor-icons/react/dist/csr/WarningCircle'

interface KitchenErrorStateProps {
  message: string | null
  onRetry: () => void
}

export default function KitchenErrorState({ message, onRetry }: KitchenErrorStateProps) {
  return (
    <Alert variant="destructive">
      <WarningCircleIcon />
      <AlertTitle>Không thể tải hàng đợi bếp</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button type="button" variant="outline" size="sm" className="h-11 px-3" onClick={onRetry}>
          <ArrowsClockwiseIcon data-icon="inline-start" />
          Thử lại
        </Button>
      </AlertAction>
    </Alert>
  )
}
