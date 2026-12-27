import { Alert, AlertTitle } from '@/components/ui/alert'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'

interface KitchenBusyAlertProps {
  lateCount: number
  activeQuantity: number
  longestWaitMinutes: number
}

export default function KitchenBusyAlert({ activeQuantity, longestWaitMinutes, lateCount }: KitchenBusyAlertProps) {
  const hours = Math.floor(longestWaitMinutes / 60)
  const minutes = longestWaitMinutes % 60
  const wait = [hours && `${hours} giờ`, minutes && `${minutes} phút`].filter(Boolean).join(' ')
  return (
    <Alert className="border-status-danger-border bg-status-danger-surface text-status-danger">
      <WarningIcon />
      <AlertTitle className="line-clamp-none">
        {lateCount ? `${lateCount} món quá hạn` : `${activeQuantity} phần chưa xong`}
        {wait && `. Chờ lâu nhất ${wait}.`}
      </AlertTitle>
    </Alert>
  )
}
