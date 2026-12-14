import type { MockRole } from '@/constants/type'

export type MockLoginBodyType = {
  email: string
  password: string
}

export type MockLoginResType = {
  data: {
    accessToken: string
    refreshToken: string
    account: {
      id: string
      name: string
      email: string
      role: (typeof MockRole)['Owner'] | (typeof MockRole)['Employee']
      avatar: string | null
    }
  }
  message: string
}
