import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { XCircleIcon } from '@phosphor-icons/react/dist/csr/XCircle'

interface TableStatusBadgeProps {
  status: string
  className?: string
  showIcon?: boolean
}

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: typeof CheckCircleIcon; variant: 'success' | 'neutral'; className?: string }
> = {
  ACTIVE: {
    label: 'Đang hoạt động',
    icon: CheckCircleIcon,
    variant: 'success',
  },
  INACTIVE: {
    label: 'Tạm ngưng',
    icon: XCircleIcon,
    variant: 'neutral',
  },
}

export default function TableStatusBadge({ status, className, showIcon = true }: TableStatusBadgeProps) {
  const config = STATUS_CONFIG[status]

  if (!config) {
    return <span className={cn('text-xs text-muted-foreground', className)}>{status}</span>
  }

  const StatusIcon = config.icon

  return (
    <Badge
      variant={config.variant}
      className={cn('gap-1.5 whitespace-nowrap px-2 py-0.5 font-medium transition-colors', className)}
    >
      {showIcon && <StatusIcon className="size-3.5" aria-hidden="true" />}
      {config.label}
    </Badge>
  )
}
