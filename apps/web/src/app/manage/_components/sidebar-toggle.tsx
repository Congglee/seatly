import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'

interface SidebarToggleProps {
  sidebarOpen: boolean
  onSidebarToggle: () => void
}

export default function SidebarToggle({ sidebarOpen, onSidebarToggle }: SidebarToggleProps) {
  return (
    <div className="invisible absolute top-[12px] -right-[16px] z-20 md:visible">
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8 rounded-md"
        onClick={onSidebarToggle}
        aria-label={sidebarOpen ? 'Thu gọn thanh bên' : 'Mở rộng thanh bên'}
      >
        <CaretLeftIcon
          className={cn('h-4 w-4 transition-transform duration-700 ease-in-out', !sidebarOpen && 'rotate-180')}
        />
      </Button>
    </div>
  )
}
