import type { AuthProfile, LoginResType as BackendLoginResType } from '@seatly/shared'

export type { AuthProfile } from '@seatly/shared'

// Backend token payload shares the contract schema; BFF keeps its own response envelopes.
export type BackendAuthTokens = BackendLoginResType

export type LoginResType = {
  data: AuthProfile
  message: string
}

export type MeResType = {
  data: AuthProfile
}
