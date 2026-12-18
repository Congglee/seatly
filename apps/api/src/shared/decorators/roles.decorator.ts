import { SetMetadata } from '@nestjs/common'
import { ROLES_KEY, StaffRoleType } from '../constants/role.constant'

export const Roles = (...roles: StaffRoleType[]) => SetMetadata(ROLES_KEY, roles)
