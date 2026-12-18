import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Button } from '@/components/ui/button'
import { ArrowRight, ClipboardList } from 'lucide-react'
import Link from 'next/link'

export default function OrdersEmptyState() {
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-12 rounded-xl">
          <ClipboardList />
        </EmptyMedia>
        <EmptyTitle>Bạn chưa có đơn nào</EmptyTitle>
        <EmptyDescription>Hãy xem thực đơn và thêm món để bắt đầu đơn hàng của bạn.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/guest/menu">
            Xem thực đơn
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  )
}
