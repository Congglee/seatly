import { redirect } from 'next/navigation'
import { getRoleHomePath } from '@/constants/auth'
import { getCurrentProfile } from '@/lib/auth/server'

export default async function Home() {
  const profile = await getCurrentProfile()

  if (!profile) {
    redirect('/login')
  }

  redirect(getRoleHomePath(profile.role))
}
