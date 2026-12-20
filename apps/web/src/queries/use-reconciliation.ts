import type { ReconciliationLedgerQueryType, ReconciliationSummaryQueryType } from '@seatly/shared'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import reconciliationApi from '@/apis/reconciliation.api'

export type ReconciliationLedgerFilters = Pick<
  ReconciliationLedgerQueryType,
  'from' | 'to' | 'kind' | 'status' | 'q' | 'limit'
>

export const reconciliationQueryKeys = {
  root: ['reconciliation'] as const,
  summaryRoot: ['reconciliation', 'summary'] as const,
  summary: (query: ReconciliationSummaryQueryType) => ['reconciliation', 'summary', query] as const,
  ledgerRoot: ['reconciliation', 'ledger'] as const,
  ledger: (query: ReconciliationLedgerFilters) => ['reconciliation', 'ledger', query] as const,
}

export const useReconciliationSummaryQuery = (query: ReconciliationSummaryQueryType) => {
  return useQuery({
    queryKey: reconciliationQueryKeys.summary(query),
    queryFn: () => reconciliationApi.getSummary(query),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export const useReconciliationLedgerQuery = (query: ReconciliationLedgerFilters) => {
  return useInfiniteQuery({
    queryKey: reconciliationQueryKeys.ledger(query),
    queryFn: ({ pageParam }) =>
      reconciliationApi.getLedger({
        ...query,
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    retry: false,
  })
}
