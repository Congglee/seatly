import { createZodDto } from 'nestjs-zod'
import { createTableBodySchema, staffTableSchema, tablesResSchema, updateTableBodySchema } from './tables.model'

export class CreateTableBodyDTO extends createZodDto(createTableBodySchema) {}

export class UpdateTableBodyDTO extends createZodDto(updateTableBodySchema) {}

export class StaffTableResDTO extends createZodDto(staffTableSchema) {}

export class TablesResDTO extends createZodDto(tablesResSchema) {}
