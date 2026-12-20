import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { LoggerModule } from 'nestjs-pino'
import { ZodSerializerInterceptor } from 'nestjs-zod'
import path from 'path'
import pino from 'pino'
import { AppController } from './app.controller'
import { AccountsModule } from './routes/accounts/accounts.module'
import { AuditModule } from './routes/audit/audit.module'
import { AuthModule } from './routes/auth/auth.module'
import { CashierShiftsModule } from './routes/cashier-shifts/cashier-shifts.module'
import { CheckoutModule } from './routes/checkout/checkout.module'
import { LimitsModule } from './routes/limits/limits.module'
import { MenuModule } from './routes/menu/menu.module'
import { OrdersModule } from './routes/orders/orders.module'
import { RealtimeModule } from './routes/realtime/realtime.module'
import { ReconciliationModule } from './routes/reconciliation/reconciliation.module'
import { ReportsModule } from './routes/reports/reports.module'
import { SepayModule } from './routes/sepay/sepay.module'
import { ServiceRequestsModule } from './routes/service-requests/service-requests.module'
import { SessionsModule } from './routes/sessions/sessions.module'
import { TablesModule } from './routes/tables/tables.module'
import { UploadsModule } from './routes/uploads/uploads.module'
import envConfig from './shared/config'
import { HttpExceptionFilter } from './shared/filters/http-exception.filter'
import { ThrottlerBehindProxyGuard } from './shared/guards/throttler-behind-proxy.guard'
import { JsonSerializeInterceptor } from './shared/interceptors/json-serialize.interceptor'
import CustomZodValidationPipe from './shared/pipes/custom-zod-validation.pipe'
import { SharedModule } from './shared/shared.module'

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: envConfig.NODE_ENV === 'test' ? 'silent' : 'info',
        serializers: {
          req(req: any) {
            return {
              method: req.method,
              url: req.url,
              query: req.query,
              params: req.params,
            }
          },
          res(res: any) {
            return { statusCode: res.statusCode }
          },
        },
        stream: pino.destination({
          dest: path.resolve('logs/app.log'),
          sync: false,
          mkdir: true,
        }),
      },
    }),
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'short',
          ttl: 60000,
          limit: 60,
        },
        {
          name: 'long',
          ttl: 120000,
          limit: 200,
        },
      ],
    }),
    SharedModule,
    AccountsModule,
    AuditModule,
    AuthModule,
    CashierShiftsModule,
    CheckoutModule,
    LimitsModule,
    MenuModule,
    TablesModule,
    SessionsModule,
    RealtimeModule,
    OrdersModule,
    ReconciliationModule,
    ReportsModule,
    SepayModule,
    ServiceRequestsModule,
    UploadsModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_PIPE,
      useClass: CustomZodValidationPipe,
    },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_INTERCEPTOR, useClass: JsonSerializeInterceptor },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
  ],
})
export class AppModule {}
