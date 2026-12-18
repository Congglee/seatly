'use client'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import SubmitButton from '@/components/submit-button'
import { ArrowRight, Users, UtensilsCrossed } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

interface GuestEntryFormProps {
  tableNumber: number
}

export default function GuestEntryForm({ tableNumber }: GuestEntryFormProps) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (name.trim().length < 2) {
      setError('Tên khách phải có ít nhất 2 ký tự')
      return
    }

    setError(null)
    setIsSubmitting(true)

    window.setTimeout(() => {
      toast.success(`Chào ${name.trim()}, bạn đã vào bàn ${tableNumber}`)
      router.push('/guest/menu')
    }, 400)
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-2xl border border-border bg-card p-6 shadow-sm">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="flex size-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10">
            <UtensilsCrossed className="size-9 text-primary" strokeWidth={1.5} />
          </div>
          <Badge className="absolute -top-2 -right-3 border-2 border-background bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground tabular-nums shadow-sm">
            #{tableNumber}
          </Badge>
        </div>
      </div>
      <div className="space-y-1.5 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Chào mừng đến bàn {tableNumber}</h1>
        <p className="mx-auto max-w-[280px] text-sm leading-relaxed text-muted-foreground">
          Nhập tên của bạn để tham gia bàn này và bắt đầu xem thực đơn.
        </p>
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-lg bg-muted/60 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        <Users className="size-3.5" strokeWidth={1.5} />
        <span>Tối đa 4 khách tại bàn này</span>
      </div>
      <form onSubmit={onSubmit} className="w-full space-y-4 pt-1">
        <div className="grid gap-2">
          <Label htmlFor="guest-name" className="text-sm font-medium text-foreground">
            Tên của bạn
          </Label>
          <Input
            id="guest-name"
            type="text"
            placeholder="Ví dụ: Nguyễn Văn An"
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(error)}
            className="h-12 rounded-xl border-border/60 bg-muted/40 px-4 text-base transition-colors duration-200 placeholder:text-muted-foreground/50 focus-visible:border-primary/50 focus-visible:ring-primary/30"
          />
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}
        </div>
        <SubmitButton
          isLoading={isSubmitting}
          className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md active:translate-y-[1px] active:scale-[0.98]"
        >
          Vào bàn
          <ArrowRight className="size-4" />
        </SubmitButton>
      </form>
      <p className="mx-auto max-w-[260px] text-center text-xs leading-relaxed text-muted-foreground/70">
        Sau khi vào bàn, bạn có thể xem thực đơn và đặt món cho bàn này.
      </p>
    </div>
  )
}
