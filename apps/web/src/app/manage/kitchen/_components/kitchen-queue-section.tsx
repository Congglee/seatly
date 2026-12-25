import KitchenQueueCard from '@/app/manage/kitchen/_components/kitchen-queue-card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import type { KitchenQueueItemType } from '@seatly/shared'
import { ChefHatIcon } from '@phosphor-icons/react/dist/csr/ChefHat'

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
      <h2 className="text-base font-semibold tracking-tight">Hàng đợi bếp ({items.length})</h2>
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
              <ChefHatIcon />
            </EmptyMedia>
            <EmptyTitle>Chưa có món chờ xử lý</EmptyTitle>
            <EmptyDescription>Hàng đợi sẽ tự cập nhật khi khách gửi món.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </section>
  )
}
