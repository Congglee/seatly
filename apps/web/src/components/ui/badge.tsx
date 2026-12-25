import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { Slot } from 'radix-ui'

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground hover:bg-primary/80',
        secondary: 'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
        destructive: 'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80',
        outline: 'text-foreground',
        ghost: 'border-transparent hover:bg-muted hover:text-muted-foreground',
        link: 'border-transparent text-primary-ink underline-offset-4 hover:underline',
        success: 'border-status-success-border bg-status-success-surface text-status-success',
        warning: 'border-status-warning-border bg-status-warning-surface text-status-warning',
        info: 'border-status-info-border bg-status-info-surface text-status-info',
        danger: 'border-status-danger-border bg-status-danger-surface text-status-danger',
        progress:
          'border-orange-500/25 bg-orange-500/12 text-orange-700 dark:border-orange-400/20 dark:text-orange-300',
        neutral: 'border-border bg-muted/60 text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span'

  return (
    <Comp data-slot="badge" data-variant={variant} className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
