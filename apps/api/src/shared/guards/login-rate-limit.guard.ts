import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common'
import { LOGIN_RATE_LIMIT_MAX_ATTEMPTS, LOGIN_RATE_LIMIT_WINDOW_MS } from '../constants/auth.constant'

interface LoginAttemptBucket {
  count: number
  resetAt: number
}

@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private readonly attempts = new Map<string, LoginAttemptBucket>()

  canActivate(context: ExecutionContext): boolean {
    // BR-100 keys the login limit by both client IP and normalized email.
    const request = context.switchToHttp().getRequest()
    const ip = request.ip ?? request.socket?.remoteAddress ?? 'unknown'
    const rawEmail = typeof request.body?.email === 'string' ? request.body.email : ''
    const key = `${ip}|${rawEmail.trim().toLowerCase()}`
    const now = Date.now()
    const current = this.attempts.get(key)

    if (!current || current.resetAt <= now) {
      this.attempts.set(key, { count: 1, resetAt: now + LOGIN_RATE_LIMIT_WINDOW_MS })
      return true
    }

    if (current.count >= LOGIN_RATE_LIMIT_MAX_ATTEMPTS) {
      throw new HttpException('Error.TooManyLoginAttempts', HttpStatus.TOO_MANY_REQUESTS)
    }

    current.count += 1
    return true
  }
}
