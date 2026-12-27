import { HttpError } from '@/lib/http'

export const isMissingGuestTab = (error: unknown) => {
  return error instanceof HttpError && [401, 404, 409].includes(error.status)
}

export const isClosedGuestTab = (error: unknown) => {
  return (
    error instanceof HttpError &&
    error.status === 409 &&
    (error.payload.message === 'Error.SessionClosed' || error.payload.message === 'Error.BillTabClosed')
  )
}
