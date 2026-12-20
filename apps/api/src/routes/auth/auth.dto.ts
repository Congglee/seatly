import { createZodDto } from 'nestjs-zod'
import {
  LoginBodySchema,
  LoginResSchema,
  LogoutBodySchema,
  MeResSchema,
  RefreshTokenBodySchema,
  RefreshTokenResSchema,
  UpdateMeBodySchema,
} from './auth.model'

export class LoginBodyDTO extends createZodDto(LoginBodySchema) {}

export class LoginResDTO extends createZodDto(LoginResSchema) {}

export class RefreshTokenBodyDTO extends createZodDto(RefreshTokenBodySchema) {}

export class RefreshTokenResDTO extends createZodDto(RefreshTokenResSchema) {}

export class LogoutBodyDTO extends createZodDto(LogoutBodySchema) {}

export class MeResDTO extends createZodDto(MeResSchema) {}

export class UpdateMeBodyDTO extends createZodDto(UpdateMeBodySchema) {}
