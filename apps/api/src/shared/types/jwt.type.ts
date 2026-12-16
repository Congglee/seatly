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
