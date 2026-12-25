import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { ForkKnifeIcon } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'

interface MenuEmptyStateProps {
  isSearch: boolean
  onClearSearch: () => void
}

export default function MenuEmptyState({ isSearch, onClearSearch }: MenuEmptyStateProps) {
  return (
    <Empty className="py-12">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="size-12 rounded-xl">
          {isSearch ? <MagnifyingGlassIcon weight="duotone" /> : <ForkKnifeIcon weight="duotone" />}
        </EmptyMedia>
        <EmptyTitle>{isSearch ? 'Không tìm thấy món phù hợp' : 'Chưa có món khả dụng'}</EmptyTitle>
        <EmptyDescription>
          {isSearch
            ? 'Thử từ khóa khác hoặc xóa tìm kiếm để xem toàn bộ thực đơn.'
            : 'Thực đơn đang được cập nhật. Vui lòng quay lại sau ít phút hoặc nhờ nhân viên hỗ trợ.'}
        </EmptyDescription>
      </EmptyHeader>
      {isSearch ? (
        <EmptyContent>
          <Button type="button" variant="outline" className="h-11" onClick={onClearSearch}>
            <XIcon data-icon="inline-start" />
            Xóa tìm kiếm
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  )
}
