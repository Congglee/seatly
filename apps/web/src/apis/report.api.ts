import type { ReportOverviewQueryType, ReportOverviewType } from '@seatly/shared'
import { http } from '@/lib/http'

const reportApi = {
  getOverview: (query: ReportOverviewQueryType) => {
    const params = new URLSearchParams({
      from: query.from,
      to: query.to,
    })

    return http.get<ReportOverviewType>(`/api/reports/overview?${params.toString()}`)
  },
}

export default reportApi
