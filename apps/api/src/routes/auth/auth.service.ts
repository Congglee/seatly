import { Injectable } from '@nestjs/common'
import { ACCESS_TOKEN_TTL_SECONDS } from '../../shared/constants/auth.constant'
import { HashingService } from '../../shared/services/hashing.service'
import { TokenService } from '../../shared/services/token.service'
import {
  InactiveMembershipException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
  RefreshTokenConflictException,
  RefreshTokenRotationConflictError,
  RestaurantSuspendedException,
  UnauthorizedAccessException,
} from './auth.error'
import {
  LoginBodyType,
  LoginResType,
  LogoutBodyType,
  MeResType,
  RefreshTokenBodyType,
  RefreshTokenResType,
} from './auth.model'
import { AuthRepository } from './auth.repo'

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly tokenService: TokenService,
    private readonly hashingService: HashingService,
  ) {}

  async login(body: LoginBodyType): Promise<LoginResType> {
    const user = await this.authRepository.findUserByEmailForLogin(body.email)

    if (!user) {
      throw InvalidCredentialsException
    }

    const isPasswordMatch = await this.hashingService.compare(body.password, user.passwordHash)

    if (!isPasswordMatch) {
      throw InvalidCredentialsException
    }

    const membership = user.membership

    if (!membership || membership.status !== 'ACTIVE') {
      throw InactiveMembershipException
    }

    if (membership.restaurant.status !== 'ACTIVE') {
      throw RestaurantSuspendedException
    }

    const accessToken = this.tokenService.signAccessToken({
      userId: user.id,
      membershipId: membership.id,
      restaurantId: membership.restaurant.id,
      role: membership.role,
    })

    const refreshToken = this.tokenService.generateRefreshToken()

    await this.authRepository.createRefreshToken({
      userId: user.id,
      tokenHash: refreshToken.tokenHash,
      expiresAt: refreshToken.expiresAt,
    })

    return {
      accessToken,
      refreshToken: refreshToken.token,
      accessTokenExpiresAt: this.getAccessTokenExpiresAt(),
      refreshTokenExpiresAt: refreshToken.expiresAt.toISOString(),
    }
  }

  async refreshToken(body: RefreshTokenBodyType): Promise<RefreshTokenResType> {
    const tokenHash = this.tokenService.hashRefreshToken(body.refreshToken)
    const storedToken = await this.authRepository.findRefreshTokenByHash(tokenHash)
    const now = new Date()

    if (!storedToken || storedToken.expiresAt <= now) {
      throw InvalidRefreshTokenException
    }

    if (storedToken.revokedAt !== null) {
      // A rotated token keeps its replacement reference so concurrent refresh callers can distinguish conflict from expiry.
      if (storedToken.replacedByTokenId !== null) {
        throw RefreshTokenConflictException
      }

      throw InvalidRefreshTokenException
    }

    const membership = storedToken.user.membership

    // Re-check membership and restaurant state before issuing rotated tokens so deactivation also blocks refresh.
    if (!membership || membership.status !== 'ACTIVE') {
      throw InactiveMembershipException
    }

    if (membership.restaurant.status !== 'ACTIVE') {
      throw RestaurantSuspendedException
    }

    const nextRefreshToken = this.tokenService.generateRefreshToken()

    try {
      await this.authRepository.rotateRefreshToken({
        oldTokenId: storedToken.id,
        userId: storedToken.userId,
        tokenHash: nextRefreshToken.tokenHash,
        expiresAt: nextRefreshToken.expiresAt,
        now,
      })
    } catch (error) {
      if (error instanceof RefreshTokenRotationConflictError) {
        throw RefreshTokenConflictException
      }

      throw error
    }

    const accessToken = this.tokenService.signAccessToken({
      userId: storedToken.user.id,
      membershipId: membership.id,
      restaurantId: membership.restaurant.id,
      role: membership.role,
    })

    return {
      accessToken,
      refreshToken: nextRefreshToken.token,
      accessTokenExpiresAt: this.getAccessTokenExpiresAt(),
      refreshTokenExpiresAt: nextRefreshToken.expiresAt.toISOString(),
    }
  }

  async logout(userId: string, body: LogoutBodyType): Promise<{ message: string }> {
    const tokenHash = this.tokenService.hashRefreshToken(body.refreshToken)
    const revoked = await this.authRepository.revokeRefreshToken({
      tokenHash,
      userId,
      now: new Date(),
    })

    if (!revoked) {
      throw InvalidRefreshTokenException
    }

    return { message: 'Logged out successfully' }
  }

  async me(userId: string): Promise<MeResType> {
    const user = await this.authRepository.findUserByIdWithMembership(userId)

    if (!user) {
      throw UnauthorizedAccessException
    }

    const membership = user.membership

    if (!membership || membership.status !== 'ACTIVE') {
      throw InactiveMembershipException
    }

    if (membership.restaurant.status !== 'ACTIVE') {
      throw RestaurantSuspendedException
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      membershipId: membership.id,
      restaurantId: membership.restaurant.id,
      restaurantName: membership.restaurant.name,
      role: membership.role,
    }
  }

  private getAccessTokenExpiresAt(): string {
    return new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString()
  }
}
