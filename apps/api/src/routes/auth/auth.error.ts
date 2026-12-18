import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common'

export const InvalidCredentialsException = new UnauthorizedException('Error.InvalidCredentials')
export const InvalidRefreshTokenException = new UnauthorizedException('Error.InvalidRefreshToken')
export const RefreshTokenConflictException = new ConflictException('Error.RefreshTokenConflict')
export const UnauthorizedAccessException = new UnauthorizedException('Error.Unauthorized')
export const InactiveMembershipException = new ForbiddenException('Error.InactiveMembership')
export const RestaurantSuspendedException = new ForbiddenException('Error.RestaurantSuspended')

export class RefreshTokenRotationConflictError extends Error {
  constructor() {
    super('Refresh token rotation conflict')
  }
}
