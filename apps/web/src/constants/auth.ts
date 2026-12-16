export const AUTH_COOKIE_ACCESS = 'accessToken'
export const AUTH_COOKIE_REFRESH = 'refreshToken'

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
  return role === StaffRole.KITCHEN ? '/manage/kitchen' : '/manage/dashboard'
}
