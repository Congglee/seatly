import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface GuestEntryErrorProps {
  title: string
  description: string
  actionLabel: string
  onAction: () => void
}

export default function GuestEntryError({ title, description, actionLabel, onAction }: GuestEntryErrorProps) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
      <div className="flex size-16 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10">
        <AlertCircle className="size-7 text-destructive" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      <Button onClick={onAction} className="w-full">
        {actionLabel}
      </Button>
    </div>
  )
}
