import { NextResponse, type NextRequest } from 'next/server'
import { AUTH_COOKIE_ACCESS, AUTH_COOKIE_REFRESH } from '@/constants/auth'

const PRIVATE_PREFIXES = ['/manage']

const isPrivatePath = (pathname: string) => {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

const redirectToRefresh = (request: NextRequest, redirectPath: string) => {
  const url = new URL('/refresh-token', request.url)
  url.searchParams.set('redirect', redirectPath)
  return NextResponse.redirect(url)
}

// Middleware performs coarse cookie checks and refresh redirects only; role checks live in server guards and NestJS.
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get(AUTH_COOKIE_ACCESS)?.value
  const refreshToken = request.cookies.get(AUTH_COOKIE_REFRESH)?.value

  if (isPrivatePath(pathname)) {
    if (!refreshToken) {
      const url = new URL('/login', request.url)
      url.searchParams.set('redirect', pathname)
      return NextResponse.redirect(url)
    }

    if (!accessToken) {
      return redirectToRefresh(request, pathname)
    }

    return NextResponse.next()
  }

  if (pathname === '/') {
    if (refreshToken && !accessToken) {
      return redirectToRefresh(request, '/')
    }

    return NextResponse.next()
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/manage', '/manage/:path*'],
}
