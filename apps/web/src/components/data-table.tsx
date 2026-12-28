'use client'

import { type HTMLAttributes, type ReactNode, useEffect, useState } from 'react'
import {
  type ColumnDef,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type SortingState,
  type Table as TanstackTable,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type DataTableUrlSync = {
  pageParam?: string
  filters: Record<string, readonly string[]>
}

type DataTableEmptyState = (args: { isFiltered: boolean; clearFilters: () => void }) => ReactNode

type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[]
  tableData: TData[]
  emptyMessage?: string
  emptyState?: DataTableEmptyState
  loading?: boolean
  loadingFallback?: ReactNode
  pageIndex?: number
  pageSize?: number
  urlSync?: DataTableUrlSync
  onRenderToolbar?: (table: TanstackTable<TData>) => ReactNode
  onRenderFooter?: (table: TanstackTable<TData>) => ReactNode
  onGetRowProps?: (row: Row<TData>) => HTMLAttributes<HTMLTableRowElement>
}

const resolveUpdater = <T,>(updater: T | ((previous: T) => T), previous: T): T =>
  typeof updater === 'function' ? (updater as (previous: T) => T)(previous) : updater

const parsePageParam = (value: string | null) => {
  if (!value || !/^\d+$/.test(value)) return 1
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 9999 ? parsed : 1
}

const areFiltersEqual = (first: ColumnFiltersState, second: ColumnFiltersState) => {
  if (first.length !== second.length) return false

  return first.every((filter, index) => {
    const other = second[index]
    return filter.id === other?.id && JSON.stringify(filter.value) === JSON.stringify(other.value)
  })
}

const readFiltersFromParams = (
  params: URLSearchParams,
  constraints: Record<string, readonly string[]>,
): ColumnFiltersState => {
  const filters: ColumnFiltersState = []

  for (const [columnId, allowedValues] of Object.entries(constraints)) {
    const raw = params.get(columnId)
    const values = raw
      ? raw
          .split(',')
          .map((value) => value.trim())
          .filter((value) => allowedValues.includes(value))
      : []

    if (values.length > 0) {
      filters.push({ id: columnId, value: Array.from(new Set(values)) })
    }
  }

  return filters
}

export default function DataTable<TData, TValue>({
  columns,
  tableData,
  emptyMessage = 'Không có kết quả.',
  emptyState,
  loading = false,
  loadingFallback,
  pageIndex = 0,
  pageSize = 10,
  urlSync,
  onRenderToolbar,
  onRenderFooter,
  onGetRowProps,
}: DataTableProps<TData, TValue>) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()
  const pageParam = urlSync?.pageParam ?? 'page'
  const constraints = urlSync?.filters ?? {}
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(() =>
    urlSync ? readFiltersFromParams(searchParams, constraints) : [],
  )
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [pagination, setPagination] = useState<PaginationState>(() => ({
    pageIndex: urlSync ? parsePageParam(searchParams.get(pageParam)) - 1 : pageIndex,
    pageSize,
  }))

  const updateUrl = (filters: ColumnFiltersState, nextPageIndex: number) => {
    if (!urlSync) return

    const next = new URLSearchParams(searchParams.toString())

    for (const columnId of Object.keys(constraints)) {
      const filter = filters.find((item) => item.id === columnId)
      const values = Array.isArray(filter?.value) ? (filter.value as string[]) : []
      if (values.length > 0) {
        next.set(columnId, values.join(','))
      } else {
        next.delete(columnId)
      }
    }

    if (nextPageIndex > 0) {
      next.set(pageParam, String(nextPageIndex + 1))
    } else {
      next.delete(pageParam)
    }

    const nextQuery = next.toString()
    if (nextQuery === queryString) return

    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false })
  }

  const handleResetPageIndex = () => {
    setPagination((current) => (current.pageIndex === 0 ? current : { ...current, pageIndex: 0 }))
  }

  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    setSorting(updater)
    handleResetPageIndex()
  }

  const handleColumnFiltersChange: OnChangeFn<ColumnFiltersState> = (updater) => {
    const nextFilters = resolveUpdater(updater, columnFilters)
    setColumnFilters(nextFilters)
    handleResetPageIndex()
    updateUrl(nextFilters, 0)
  }

  const handlePaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const nextPagination = resolveUpdater(updater, pagination)
    setPagination(nextPagination)
    updateUrl(columnFilters, nextPagination.pageIndex)
  }

  const table = useReactTable({
    data: tableData,
    columns,
    onSortingChange: handleSortingChange,
    onColumnFiltersChange: handleColumnFiltersChange,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: handlePaginationChange,
    autoResetPageIndex: false,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      pagination,
    },
  })

  const pageCount = table.getPageCount()

  useEffect(() => {
    if (!urlSync) return

    const params = new URLSearchParams(queryString)
    const nextSynced = readFiltersFromParams(params, constraints)
    setColumnFilters((current) => {
      const localOnly = current.filter((filter) => !(filter.id in constraints))
      const nextFilters = [...nextSynced, ...localOnly]
      return areFiltersEqual(current, nextFilters) ? current : nextFilters
    })
    const nextPageIndex = parsePageParam(params.get(pageParam)) - 1
    setPagination((current) =>
      current.pageIndex === nextPageIndex ? current : { ...current, pageIndex: nextPageIndex },
    )
    // Only resync when the URL query changes, not on every state or constraint identity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString])

  useEffect(() => {
    if (!urlSync || pageCount <= 0 || pagination.pageIndex < pageCount) return

    const nextPageIndex = pageCount - 1
    setPagination((current) => ({ ...current, pageIndex: nextPageIndex }))
    const next = new URLSearchParams(searchParams.toString())
    if (nextPageIndex > 0) {
      next.set(pageParam, String(nextPageIndex + 1))
    } else {
      next.delete(pageParam)
    }
    const nextQuery = next.toString()
    router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false })
  }, [pageCount, pageParam, pagination.pageIndex, pathname, router, searchParams, urlSync])

  useEffect(() => {
    if (urlSync) return
    table.setPagination({ pageIndex, pageSize })
  }, [pageIndex, pageSize, table, urlSync])

  const isFiltered = table
    .getState()
    .columnFilters.some((filter) =>
      Array.isArray(filter.value) ? filter.value.length > 0 : String(filter.value ?? '').trim().length > 0,
    )
  const clearFilters = () => table.resetColumnFilters()

  return (
    <div className="w-full min-w-0">
      {onRenderToolbar?.(table)}
      {loading ? (
        (loadingFallback ?? (
          <div className="rounded-md border">
            <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">Đang tải...</div>
          </div>
        ))
      ) : table.getRowModel().rows.length === 0 ? (
        <div className="rounded-md border">
          {emptyState ? (
            emptyState({ isFiltered, clearFilters })
          ) : (
            <div className="flex h-24 items-center justify-center px-4 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} {...onGetRowProps?.(row)}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {onRenderFooter?.(table)}
    </div>
  )
}
