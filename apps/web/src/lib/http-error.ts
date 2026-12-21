export type ApiErrorPayload = {
  message?: string | string[]
  errors?: Array<{ message?: string; path?: string | string[] }>
  statusCode?: number
  error?: string
}

export class HttpError extends Error {
  status: number
  payload: ApiErrorPayload

  constructor(status: number, payload: ApiErrorPayload, message = 'HTTP Error') {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.payload = payload
  }
}
