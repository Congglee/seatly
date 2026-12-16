import { withAuthRefreshLock } from '@/lib/auth/refresh-lock'
import { http } from '@/lib/http'
import type { LoginBodyType, LoginResType, MeResType } from '@/schemas/auth.schema'

const authApi = {
  login: (body: LoginBodyType) => http.post<LoginResType>('/api/auth/login', body),
  logout: () => http.post<{ message: string }>('/api/auth/logout', {}),
  me: () => withAuthRefreshLock(() => http.get<MeResType>('/api/auth/me')),
}

export default authApi
