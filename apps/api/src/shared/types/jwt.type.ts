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
}

export interface RealtimeTokenPayload extends RealtimeTokenPayloadCreate {
  scope: 'realtime'
  uuid: string
  exp?: number
  iat?: number
}
