export const REQUEST_USER_KEY = 'user'

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60
export const REALTIME_TOKEN_TTL_SECONDS = 5 * 60
export const GUEST_SESSION_TOKEN_TTL_SECONDS = 24 * 60 * 60
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const LOGIN_RATE_LIMIT_WINDOW_MS = 60 * 1000
export const LOGIN_RATE_LIMIT_MAX_ATTEMPTS = 5

export const AuthType = {
  Bearer: 'Bearer',
  None: 'None',
} as const

export type AuthTypeType = (typeof AuthType)[keyof typeof AuthType]

export const ConditionGuard = {
  And: 'And',
  Or: 'Or',
} as const

export type ConditionGuardType = (typeof ConditionGuard)[keyof typeof ConditionGuard]
