import { createZodDto } from 'nestjs-zod'
import { reportOverviewQuerySchema, reportOverviewSchema } from './reports.model'

export class ReportOverviewQueryDTO extends createZodDto(reportOverviewQuerySchema) {}

export class ReportOverviewResDTO extends createZodDto(reportOverviewSchema) {}
