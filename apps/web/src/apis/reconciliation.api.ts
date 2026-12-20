import type {
  ReconciliationLedgerQueryType,
  ReconciliationLedgerResType,
  ReconciliationSummaryQueryType,
  ReconciliationSummaryType,
} from '@seatly/shared'
import { http } from '@/lib/http'

const reconciliationApi = {
  getSummary: (query: Partial<ReconciliationSummaryQueryType> = {}) => {
    const params = new URLSearchParams()

    if (query.from) params.set('from', query.from)
    if (query.to) params.set('to', query.to)

    const search = params.toString()
    return http.get<ReconciliationSummaryType>(`/api/reconciliation/summary${search ? `?${search}` : ''}`)
  },
  getLedger: (query: Partial<ReconciliationLedgerQueryType> = {}) => {
    const params = new URLSearchParams()

    if (query.from) params.set('from', query.from)
    if (query.to) params.set('to', query.to)
    if (query.kind) params.set('kind', query.kind)
    if (query.status) params.set('status', query.status)
    if (query.q) params.set('q', query.q)
    if (query.cursor) params.set('cursor', query.cursor)
    if (query.limit) params.set('limit', String(query.limit))

    const search = params.toString()
    return http.get<ReconciliationLedgerResType>(`/api/reconciliation/ledger${search ? `?${search}` : ''}`)
  },
}

export default reconciliationApi
