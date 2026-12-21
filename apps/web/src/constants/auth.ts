export const AUTH_COOKIE_ACCESS = 'accessToken'
export const AUTH_COOKIE_REFRESH = 'refreshToken'
export const AUTH_REFRESH_REQUIRED_HEADER = 'x-seatly-auth-refresh'

export const StaffRole = {
  OWNER: 'OWNER',
  EMPLOYEE: 'EMPLOYEE',
  KITCHEN: 'KITCHEN',
} as const

export type StaffRoleType = (typeof StaffRole)[keyof typeof StaffRole]

export const STAFF_ROLE_LABELS: Record<StaffRoleType, string> = {
  OWNER: 'Chủ quán',
  EMPLOYEE: 'Nhân viên',
  KITCHEN: 'Bếp',
}

export const getRoleHomePath = (role: StaffRoleType): string => {
  if (role === StaffRole.KITCHEN) return '/manage/kitchen'
  if (role === StaffRole.EMPLOYEE) return '/manage/orders'
  return '/manage/dashboard'
}
