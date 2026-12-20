import { HttpError } from '@/lib/http'

export const isMissingGuestSession = (error: unknown) => {
  return error instanceof HttpError && [401, 404, 409].includes(error.status)
}

export const isClosedGuestSession = (error: unknown) => {
  return error instanceof HttpError && error.status === 409 && error.payload.message === 'Error.SessionClosed'
}
