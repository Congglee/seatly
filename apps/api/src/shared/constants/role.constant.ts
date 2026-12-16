export const StaffRole = {
  OWNER: 'OWNER',
  EMPLOYEE: 'EMPLOYEE',
  KITCHEN: 'KITCHEN',
} as const

export type StaffRoleType = (typeof StaffRole)[keyof typeof StaffRole]

export const ROLES_KEY = 'roles'
