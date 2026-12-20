import { Global, Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { AccessTokenGuard } from './guards/access-token.guard'
import { AuthenticationGuard } from './guards/authentication.guard'
import { GuestSessionGuard } from './guards/guest-session.guard'
import { RolesGuard } from './guards/roles.guard'
import { EmailService } from './services/email.service'
import { HashingService } from './services/hashing.service'
import { PrismaService } from './services/prisma.service'
import { TokenService } from './services/token.service'

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [
    PrismaService,
    HashingService,
    TokenService,
    EmailService,
    AccessTokenGuard,
    GuestSessionGuard,
    RolesGuard,
    {
      provide: APP_GUARD,
      useClass: AuthenticationGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
  exports: [PrismaService, HashingService, TokenService, EmailService],
})
export class SharedModule {}
