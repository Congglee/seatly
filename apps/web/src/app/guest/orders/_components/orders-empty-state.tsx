import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Button } from '@/components/ui/button'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'
import Link from 'next/link'

export default function OrdersEmptyState() {
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-12 rounded-xl">
          <ClipboardTextIcon weight="duotone" />
        </EmptyMedia>
        <EmptyTitle>Bạn chưa có đơn nào</EmptyTitle>
        <EmptyDescription>Hãy xem thực đơn và thêm món để bắt đầu đơn hàng của bạn.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild>
          <Link href="/guest/menu">
            Xem thực đơn
            <ArrowRightIcon data-icon="inline-end" />
          </Link>
        </Button>
      </EmptyContent>
    </Empty>
  )
}
