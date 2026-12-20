import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import envConfig from '../config'
import {
  ACCESS_TOKEN_TTL_SECONDS,
  GUEST_SESSION_TOKEN_TTL_SECONDS,
  REALTIME_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_MS,
} from '../constants/auth.constant'
import {
  AccessTokenPayload,
  AccessTokenPayloadCreate,
  GuestSessionTokenPayload,
  GuestSessionTokenPayloadCreate,
  RealtimeTokenPayload,
  RealtimeTokenPayloadCreate,
} from '../types/jwt.type'

@Injectable()
export class TokenService {
  constructor(private readonly jwtService: JwtService) {}

  signAccessToken(payload: AccessTokenPayloadCreate): string {
    return this.jwtService.sign(
      { ...payload, uuid: randomUUID() },
      {
        secret: envConfig.ACCESS_TOKEN_SECRET,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        algorithm: 'HS256',
      },
    )
  }

  verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    return this.jwtService.verifyAsync<AccessTokenPayload>(token, {
      secret: envConfig.ACCESS_TOKEN_SECRET,
    })
  }

  signRealtimeToken(
    payload: RealtimeTokenPayloadCreate,
    ttlSeconds = REALTIME_TOKEN_TTL_SECONDS,
  ): { token: string; expiresAt: string } {
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000)
    const token = this.jwtService.sign(
      {
        ...payload,
        scope: 'realtime',
        uuid: randomUUID(),
      },
      {
        secret: this.getRealtimeTokenSecret(),
        expiresIn: ttlSeconds,
        algorithm: 'HS256',
      },
    )

    return { token, expiresAt: expiresAt.toISOString() }
  }

  async verifyRealtimeToken(token: string): Promise<RealtimeTokenPayload> {
    const payload = await this.jwtService.verifyAsync<RealtimeTokenPayload>(token, {
      secret: this.getRealtimeTokenSecret(),
    })

    if (payload.scope !== 'realtime' || typeof payload.exp !== 'number') {
      throw new Error('Invalid realtime token')
    }

    return payload
  }

  private getRealtimeTokenSecret() {
    return createHash('sha256').update(`${envConfig.ACCESS_TOKEN_SECRET}:realtime`).digest('hex')
  }

  signGuestSessionToken(payload: GuestSessionTokenPayloadCreate): { token: string; expiresAt: string } {
    const expiresAt = new Date(Date.now() + GUEST_SESSION_TOKEN_TTL_SECONDS * 1000)
    const token = this.jwtService.sign(
      {
        ...payload,
        scope: 'guest_session',
        uuid: randomUUID(),
      },
      {
        secret: this.getGuestSessionTokenSecret(),
        expiresIn: GUEST_SESSION_TOKEN_TTL_SECONDS,
        algorithm: 'HS256',
      },
    )

    return { token, expiresAt: expiresAt.toISOString() }
  }

  async verifyGuestSessionToken(token: string): Promise<GuestSessionTokenPayload> {
    const payload = await this.jwtService.verifyAsync<GuestSessionTokenPayload>(token, {
      secret: this.getGuestSessionTokenSecret(),
    })

    if (payload.scope !== 'guest_session' || payload.role !== 'GUEST') {
      throw new Error('Invalid guest session token')
    }

    return payload
  }

  private getGuestSessionTokenSecret() {
    return createHash('sha256').update(`${envConfig.ACCESS_TOKEN_SECRET}:guest-session`).digest('hex')
  }

  generateRefreshToken(): { token: string; tokenHash: string; expiresAt: Date } {
    // Refresh tokens are opaque random secrets; only their SHA-256 hash is persisted.
    const token = randomBytes(32).toString('base64url')

    return {
      token,
      tokenHash: this.hashRefreshToken(token),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    }
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
