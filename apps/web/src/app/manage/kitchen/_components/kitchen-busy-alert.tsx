import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'

interface KitchenBusyAlertProps {
  activeQuantity: number
  longestWaitMinutes: number
}

export default function KitchenBusyAlert({ activeQuantity, longestWaitMinutes }: KitchenBusyAlertProps) {
  return (
    <Alert className="border-status-danger-border bg-status-danger-surface text-status-danger">
      <WarningIcon />
      <AlertTitle>Quán đang đông</AlertTitle>
      <AlertDescription className="text-status-danger/90">
        Hiện có {activeQuantity} phần món chưa xong
        {longestWaitMinutes > 0 ? `, món chờ lâu nhất ${longestWaitMinutes} phút` : ''}. Ưu tiên món sắp trễ hoặc đã quá
        hạn và theo dõi thời gian chờ trong từng nhóm bàn.
      </AlertDescription>
    </Alert>
  )
}
