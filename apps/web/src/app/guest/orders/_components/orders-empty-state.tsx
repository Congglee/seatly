import { ArrowRight, ClipboardList } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function OrdersEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-muted/60">
        <ClipboardList className="size-7 text-muted-foreground/60" strokeWidth={1.5} />
      </div>
      <div className="max-w-[280px] space-y-1.5">
        <h3 className="text-base font-semibold text-foreground">Bạn chưa có đơn nào</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Hãy xem thực đơn và thêm món để bắt đầu đơn hàng của bạn.
        </p>
      </div>
      <Button asChild>
        <Link href="/guest/menu">
          Xem thực đơn
          <ArrowRight className="size-4" />
        </Link>
      </Button>
    </div>
  )
}
