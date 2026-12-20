import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { TriangleAlert } from 'lucide-react'

interface KitchenBusyAlertProps {
  activeQuantity: number
  longestWaitMinutes: number
}

export default function KitchenBusyAlert({ activeQuantity, longestWaitMinutes }: KitchenBusyAlertProps) {
  return (
    <Alert className="border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300">
      <TriangleAlert />
      <AlertTitle>Quán đang đông</AlertTitle>
      <AlertDescription className="text-red-800/90 dark:text-red-300/90">
        Hiện có {activeQuantity} phần món chưa xong
        {longestWaitMinutes > 0 ? `, món chờ lâu nhất ${longestWaitMinutes} phút` : ''}. Ưu tiên món sắp trễ hoặc đã quá
        hạn và theo dõi thời gian chờ trên từng thẻ món.
      </AlertDescription>
    </Alert>
  )
}
