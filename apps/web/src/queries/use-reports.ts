import type { ReportOverviewQueryType } from '@seatly/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import reportApi from '@/apis/report.api'

export const reportQueryKeys = {
  overviewRoot: ['reports', 'overview'] as const,
  overview: (query: ReportOverviewQueryType) => ['reports', 'overview', query] as const,
}

export const useReportOverviewQuery = (query: ReportOverviewQueryType) => {
  return useQuery({
    queryKey: reportQueryKeys.overview(query),
    queryFn: () => reportApi.getOverview(query),
    placeholderData: keepPreviousData,
    retry: false,
  })
}
