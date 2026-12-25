import { Button } from '@/components/ui/button'
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from '@/components/ui/pagination'
import { RANGE } from '@/constants/pagination'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'

interface AutoPaginationProps {
  page: number
  pageSize: number
  onClick?: (pageNumber: number) => void
}

export default function AutoPagination({ page, pageSize, onClick = () => {} }: AutoPaginationProps) {
  if (pageSize <= 1) return null

  const renderPagination = () => {
    let dotAfter = false
    let dotBefore = false

    const renderDotBefore = () => {
      if (!dotBefore) {
        dotBefore = true
        return (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )
      }
      return null
    }

    const renderDotAfter = () => {
      if (!dotAfter) {
        dotAfter = true
        return (
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
        )
      }
      return null
    }

    return Array(pageSize)
      .fill(0)
      .map((_, index) => {
        const pageNumber = index + 1

        if (page <= RANGE * 2 + 1 && pageNumber > page + RANGE && pageNumber < pageSize - RANGE + 1) {
          return renderDotAfter()
        } else if (page > RANGE * 2 + 1 && page < pageSize - RANGE * 2) {
          if (pageNumber < page - RANGE && pageNumber > RANGE) {
            return renderDotBefore()
          } else if (pageNumber > page + RANGE && pageNumber < pageSize - RANGE + 1) {
            return renderDotAfter()
          }
        } else if (page >= pageSize - RANGE * 2 && pageNumber > RANGE && pageNumber < page - RANGE) {
          return renderDotBefore()
        }

        return (
          <PaginationItem key={index}>
            <Button
              onClick={() => onClick(pageNumber)}
              variant={pageNumber === page ? 'outline' : 'ghost'}
              className="size-11 p-0"
              aria-current={pageNumber === page ? 'page' : undefined}
            >
              {pageNumber}
            </Button>
          </PaginationItem>
        )
      })
  }

  return (
    <Pagination>
      <PaginationContent className="flex-wrap justify-center">
        <PaginationItem>
          <Button
            disabled={page === 1}
            className="h-11 gap-1 px-3"
            variant="ghost"
            aria-label="Trang trước"
            onClick={() => onClick(page - 1)}
          >
            <CaretLeftIcon className="h-4 w-4" /> Trước
          </Button>
        </PaginationItem>
        {renderPagination()}
        <PaginationItem>
          <Button
            disabled={page === pageSize}
            className="h-11 gap-1 px-3"
            variant="ghost"
            aria-label="Trang sau"
            onClick={() => onClick(page + 1)}
          >
            Sau <CaretRightIcon className="h-4 w-4" />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
