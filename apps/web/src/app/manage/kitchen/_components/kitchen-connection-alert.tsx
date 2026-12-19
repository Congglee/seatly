import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { WifiOff } from 'lucide-react'

export default function KitchenConnectionAlert() {
  return (
    <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300">
      <WifiOff />
      <AlertTitle>Mất kết nối tới hệ thống</AlertTitle>
      <AlertDescription className="text-amber-800/90 dark:text-amber-300/90">
        Bếp vẫn xem được dữ liệu đã tải; khi có mạng lại, hàng đợi sẽ được tải lại trước khi tiếp tục thao tác.
      </AlertDescription>
    </Alert>
  )
}
