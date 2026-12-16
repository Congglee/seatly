import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common'
import { ZodSerializerDto } from 'nestjs-zod'
import { ActiveUser } from '../../shared/decorators/active-user.decorator'
import { IsPublic } from '../../shared/decorators/auth.decorator'
import { MessageResDTO } from '../../shared/dtos/response.dto'
import { LoginRateLimitGuard } from '../../shared/guards/login-rate-limit.guard'
import { LoginBodyDTO, LoginResDTO, LogoutBodyDTO, MeResDTO, RefreshTokenBodyDTO, RefreshTokenResDTO } from './auth.dto'
import { AuthService } from './auth.service'

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @IsPublic()
  @UseGuards(LoginRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(LoginResDTO)
  login(@Body() body: LoginBodyDTO) {
    return this.authService.login(body)
  }

  @Post('refresh-token')
  @IsPublic()
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(RefreshTokenResDTO)
  refreshToken(@Body() body: RefreshTokenBodyDTO) {
    return this.authService.refreshToken(body)
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ZodSerializerDto(MessageResDTO)
  logout(@Body() body: LogoutBodyDTO, @ActiveUser('userId') userId: string) {
    return this.authService.logout(userId, body)
  }

  @Get('me')
  @ZodSerializerDto(MeResDTO)
  me(@ActiveUser('userId') userId: string) {
    return this.authService.me(userId)
  }
}
