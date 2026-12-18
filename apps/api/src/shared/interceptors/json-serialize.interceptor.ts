import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'

/**
 * Convert the response to plain JSON before the Zod serializer runs.
 * Dates become ISO strings so they match DateTimeSchema.
 */
@Injectable()
export class JsonSerializeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => {
        if (data === null || data === undefined) {
          return data
        }

        return JSON.parse(JSON.stringify(data)) as unknown
      }),
    )
  }
}
