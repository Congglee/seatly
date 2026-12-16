import LoginCard from '@/app/(public)/(auth)/login/_components/login-card'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH, getRoleHomePath } from '@/constants/auth'
import { getCurrentProfile } from '@/lib/auth/server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string }>
}

export default async function Login({ searchParams }: LoginPageProps) {
  const profile = await getCurrentProfile()

  if (profile) {
    redirect(getRoleHomePath(profile.role))
  }

  const cookieStore = await cookies()
  const accessToken = cookieStore.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = cookieStore.get(AUTH_COOKIE_REFRESH)?.value

  if (!accessToken && refreshToken) {
    redirect('/refresh-token?redirect=/')
  }

  const { redirect: redirectTo } = await searchParams

  return <LoginCard redirectTo={redirectTo} />
}
