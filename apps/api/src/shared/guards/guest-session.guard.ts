import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { TokenService } from '../services/token.service'
import type { GuestSessionTokenPayload } from '../types/jwt.type'

@Injectable()
export class GuestSessionGuard implements CanActivate {
  constructor(private readonly tokenService: TokenService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers?: { authorization?: string }
      params?: { tabId?: string }
    }>()
    const [scheme, token] = request.headers?.authorization?.split(' ') ?? []

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Error.MissingGuestSessionToken')
    }

    let payload: GuestSessionTokenPayload

    try {
      payload = await this.tokenService.verifyGuestSessionToken(token)
    } catch {
      throw new UnauthorizedException('Error.InvalidGuestSessionToken')
    }

    const tabId = request.params?.tabId

    if (!tabId || !payload.tabId || payload.tabId !== tabId) {
      throw new UnauthorizedException('Error.InvalidGuestSessionToken')
    }

    return true
  }
}
