const getAppBaseUrl = () => {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')

  if (configuredUrl) {
    return configuredUrl
  }

  if (typeof window !== 'undefined') {
    return window.location.origin
  }

  return 'http://localhost:3000'
}

export const getTableLink = (token: string) => {
  return `${getAppBaseUrl()}/t/${encodeURIComponent(token)}`
}
