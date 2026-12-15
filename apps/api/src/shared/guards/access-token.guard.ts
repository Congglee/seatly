import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'

/**
 * Placeholder for the bearer token guard.
 * Token verification will be implemented together with the auth module.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    throw new UnauthorizedException('Error.Unauthorized')
  }
}
