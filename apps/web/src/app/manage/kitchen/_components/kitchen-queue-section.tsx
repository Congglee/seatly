import KitchenQueueCard from '@/app/manage/kitchen/_components/kitchen-queue-card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import type { KitchenQueueItemType } from '@seatly/shared'
import { ChefHat } from 'lucide-react'

interface KitchenQueueSectionProps {
  items: KitchenQueueItemType[]
  now: number
  pendingItemId: string | null
  actionsDisabled: boolean
  onAdvance: (item: KitchenQueueItemType) => void
  onReject: (item: KitchenQueueItemType) => void
}

export default function KitchenQueueSection({
  items,
  now,
  pendingItemId,
  actionsDisabled,
  onAdvance,
  onReject,
}: KitchenQueueSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">Hàng đợi đang xử lý</h2>
          <p className="text-xs text-muted-foreground">
            {items.length > 0
              ? `${items.length} món đang chờ nhận hoặc chế biến, sắp theo hạn hoàn thành.`
              : 'Hiện chưa có món nào đang chờ bếp.'}
          </p>
        </div>
      </div>
      {items.length > 0 ? (
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <KitchenQueueCard
              key={item.id}
              item={item}
              now={now}
              isPending={pendingItemId === item.id}
              isBusy={pendingItemId !== null}
              actionsDisabled={actionsDisabled}
              onAdvance={onAdvance}
              onReject={onReject}
            />
          ))}
        </div>
      ) : (
        <Empty className="border border-dashed border-border bg-card/60">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ChefHat />
            </EmptyMedia>
            <EmptyTitle>Chưa có món chờ xử lý</EmptyTitle>
            <EmptyDescription>Chưa có món mới. Hàng đợi sẽ tự xuất hiện khi khách gửi món.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </section>
  )
}
