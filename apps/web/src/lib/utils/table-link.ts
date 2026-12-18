import envConfig from '@/config/environment'

const appBaseUrl = envConfig.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')

export const getTableLink = (token: string) => {
  return `${appBaseUrl}/t/${encodeURIComponent(token)}`
}
