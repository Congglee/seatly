import type { StaffRoleType } from '@/constants/auth'

export type LoginBodyType = {
  email: string
  password: string
}

export type AuthProfile = {
  id: string
  email: string
  displayName: string
  membershipId: string
  restaurantId: string
  restaurantName: string
  role: StaffRoleType
}

export type BackendAuthTokens = {
  accessToken: string
  refreshToken: string
  accessTokenExpiresAt: string
  refreshTokenExpiresAt: string
}

export type LoginResType = {
  data: AuthProfile
  message: string
}

export type MeResType = {
  data: AuthProfile
}
