import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { CircleCheck, CircleX } from 'lucide-react'

interface TableStatusBadgeProps {
  status: string
  className?: string
  showIcon?: boolean
}

const STATUS_CONFIG: Record<string, { label: string; icon: typeof CircleCheck; className: string }> = {
  ACTIVE: {
    label: 'Đang hoạt động',
    icon: CircleCheck,
    className:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/25 hover:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-400/20',
  },
  INACTIVE: {
    label: 'Tạm ngưng',
    icon: CircleX,
    className:
      'bg-zinc-500/10 text-zinc-600 border-zinc-500/20 hover:bg-zinc-500/15 dark:text-zinc-400 dark:border-zinc-400/15',
  },
}

const TableStatusBadge = ({ status, className, showIcon = true }: TableStatusBadgeProps) => {
  const config = STATUS_CONFIG[status]

  if (!config) {
    return <span className={cn('text-xs text-muted-foreground', className)}>{status}</span>
  }

  const StatusIcon = config.icon

  return (
    <Badge
      variant="outline"
      className={cn('gap-1.5 whitespace-nowrap px-2 py-0.5 font-medium transition-colors', config.className, className)}
    >
      {showIcon && <StatusIcon className="size-3.5" />}
      {config.label}
    </Badge>
  )
}

export default TableStatusBadge
