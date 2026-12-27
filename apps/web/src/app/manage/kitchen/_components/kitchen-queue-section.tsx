import KitchenQueueGroupCard from '@/app/manage/kitchen/_components/kitchen-queue-group-card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { groupKitchenQueueByTableTab } from '@/lib/utils/kitchen-dispatch'
import type { KitchenTabQueueItemType, KitchenUpdateOrderItemStatusBodyType } from '@seatly/shared'
import { ChefHatIcon } from '@phosphor-icons/react/dist/csr/ChefHat'

type KitchenAdvanceStatus = Exclude<KitchenUpdateOrderItemStatusBodyType['status'], 'REJECTED'>

interface KitchenQueueSectionProps {
  items: KitchenTabQueueItemType[]
  now: number
  selectedItemIds: ReadonlySet<string>
  pendingItemId: string | null
  pendingBulkKey: string | null
  actionsDisabled: boolean
  onToggleItems: (itemIds: string[], checked: boolean) => void
  onAdvance: (item: KitchenTabQueueItemType) => void
  onBulkAdvance: (items: KitchenTabQueueItemType[], nextStatus: KitchenAdvanceStatus) => void
  onReject: (item: KitchenTabQueueItemType) => void
}

export default function KitchenQueueSection({
  items,
  now,
  selectedItemIds,
  pendingItemId,
  pendingBulkKey,
  actionsDisabled,
  onToggleItems,
  onAdvance,
  onBulkAdvance,
  onReject,
}: KitchenQueueSectionProps) {
  const groups = groupKitchenQueueByTableTab(items)

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold tracking-tight">Hàng đợi bếp ({items.length})</h2>
      {items.length > 0 ? (
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <KitchenQueueGroupCard
              key={group.key}
              group={group}
              now={now}
              selectedItemIds={selectedItemIds}
              pendingItemId={pendingItemId}
              pendingBulkKey={pendingBulkKey}
              actionsDisabled={actionsDisabled}
              onToggleItems={onToggleItems}
              onAdvance={onAdvance}
              onBulkAdvance={onBulkAdvance}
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
