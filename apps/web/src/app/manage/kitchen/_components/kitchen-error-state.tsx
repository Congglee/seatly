import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { AlertCircle, RefreshCw } from 'lucide-react'

interface KitchenErrorStateProps {
  message: string | null
  onRetry: () => void
}

export default function KitchenErrorState({ message, onRetry }: KitchenErrorStateProps) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Không thể tải hàng đợi bếp</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw data-icon="inline-start" />
          Thử lại
        </Button>
      </AlertAction>
    </Alert>
  )
}
