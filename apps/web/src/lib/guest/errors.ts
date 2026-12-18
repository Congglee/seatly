import { HttpError } from '@/lib/http'

export const isMissingGuestSession = (error: unknown) => {
  return error instanceof HttpError && [401, 404, 409].includes(error.status)
}
