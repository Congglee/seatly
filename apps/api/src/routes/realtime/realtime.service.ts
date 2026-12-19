import { Injectable } from '@nestjs/common'
import { TokenService } from '../../shared/services/token.service'
import type { AccessTokenPayload } from '../../shared/types/jwt.type'
import type { RealtimeTokenResType } from './realtime.model'

@Injectable()
export class RealtimeService {
  constructor(private readonly tokenService: TokenService) {}

  createStaffToken(user: AccessTokenPayload): RealtimeTokenResType {
    return this.tokenService.signRealtimeToken({
      role: user.role,
      restaurantId: user.restaurantId,
      membershipId: user.membershipId,
    })
  }
}
