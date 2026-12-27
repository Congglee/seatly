import type { StaffRoleType } from '../constants/role.constant'

export interface AccessTokenPayloadCreate {
  userId: string
  membershipId: string
  restaurantId: string
  role: StaffRoleType
}

export interface AccessTokenPayload extends AccessTokenPayloadCreate {
  uuid: string
  exp?: number
  iat?: number
}

export interface RealtimeTokenPayloadCreate {
  role: StaffRoleType | 'GUEST'
  restaurantId: string
  membershipId?: string
  sessionId?: string
  tabId?: string
}

export interface RealtimeTokenPayload extends RealtimeTokenPayloadCreate {
  scope: 'realtime'
  uuid: string
  exp?: number
  iat?: number
}

export interface GuestSessionTokenPayloadCreate {
  role: 'GUEST'
  sessionId: string
  tabId: string
  restaurantId: string
}

export interface GuestSessionTokenPayload extends GuestSessionTokenPayloadCreate {
  scope: 'guest_session'
  uuid: string
  exp?: number
  iat?: number
}
