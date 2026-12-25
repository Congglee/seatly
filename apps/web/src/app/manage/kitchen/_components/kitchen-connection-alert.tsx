import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { WifiSlashIcon } from '@phosphor-icons/react/dist/csr/WifiSlash'

export default function KitchenConnectionAlert() {
  return (
    <Alert className="border-status-warning-border bg-status-warning-surface text-status-warning">
      <WifiSlashIcon />
      <AlertTitle>Mất kết nối tới hệ thống</AlertTitle>
      <AlertDescription className="text-status-warning/90">
        Bếp vẫn xem được dữ liệu đã tải nhưng thao tác thay đổi trạng thái món đang tạm khoá cho tới khi kết nối lại và
        hàng đợi được đồng bộ.
      </AlertDescription>
    </Alert>
  )
}
