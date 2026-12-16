import { Module } from '@nestjs/common'
import { LoginRateLimitGuard } from '../../shared/guards/login-rate-limit.guard'
import { AuthController } from './auth.controller'
import { AuthRepository } from './auth.repo'
import { AuthService } from './auth.service'

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, LoginRateLimitGuard],
})
export class AuthModule {}
