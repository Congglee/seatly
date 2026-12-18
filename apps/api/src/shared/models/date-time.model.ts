import { z } from 'zod'

/**
 * DateTime schema: accepts an ISO string and returns a Date.
 * The overwrite keeps the JSON Schema type as string (so Swagger can show it),
 * while the output type is Date to match database models.
 */
export const DateTimeSchema = z.iso.datetime({ offset: true, local: true }).overwrite(((value: string) => {
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
  return new Date(hasTimezone ? value : `${value}Z`)
}) as any) as unknown as z.ZodType<Date, string>
