import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { AUTH_COOKIE_REFRESH, getRoleHomePath, type StaffRoleType } from '@/constants/auth'
import { getCurrentProfile } from '@/lib/auth/server'

export const requireStaffProfile = async (allowedRoles?: StaffRoleType[]) => {
  const profile = await getCurrentProfile()

  if (!profile) {
    const cookieStore = await cookies()
    const hasRefreshToken = Boolean(cookieStore.get(AUTH_COOKIE_REFRESH)?.value)

    redirect(hasRefreshToken ? '/refresh-token?redirect=/manage/dashboard' : '/login')
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    redirect(getRoleHomePath(profile.role))
  }

  return profile
}
