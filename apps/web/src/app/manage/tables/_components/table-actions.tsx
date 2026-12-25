import { Button } from '@/components/ui/button'
import type { StaffTableType } from '@seatly/shared'
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'

interface TableActionsProps {
  table: StaffTableType
  onOpenService: (table: StaffTableType) => void
  onOpenConfig: (table: StaffTableType) => void
}

export default function TableActions({ table, onOpenService, onOpenConfig }: TableActionsProps) {
  const hasSession = Boolean(table.currentSession)
  const serviceLabel = hasSession ? 'Xem phiên' : table.status === 'ACTIVE' ? 'Mở phiên' : 'Chi tiết'

  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        type="button"
        variant={hasSession || table.status === 'ACTIVE' ? 'outline' : 'ghost'}
        size="sm"
        className="h-11 gap-1.5 px-3 text-sm"
        onClick={() => onOpenService(table)}
      >
        {serviceLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-lg"
        aria-label={`Cấu hình bàn ${table.name}`}
        title="Cấu hình & mã QR"
        onClick={() => onOpenConfig(table)}
      >
        <SlidersHorizontalIcon className="size-4" />
      </Button>
    </div>
  )
}
