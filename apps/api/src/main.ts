import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import helmet from 'helmet'
import { Logger } from 'nestjs-pino'
import { cleanupOpenApiDoc } from 'nestjs-zod'
import { AppModule } from './app.module'
import envConfig from './shared/config'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, rawBody: true })

  app.useLogger(app.get(Logger))
  app.use(helmet({ contentSecurityPolicy: false }))
  app.set('trust proxy', 'loopback')
  app.enableCors({ origin: true })

  const config = new DocumentBuilder()
    .setTitle('Seatly API')
    .setDescription('API cho Seatly.')
    .setVersion('0.0.0')
    .addBearerAuth()
    .build()

  const document = SwaggerModule.createDocument(app, config)
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document), {
    swaggerOptions: { persistAuthorization: true },
  })

  await app.listen(envConfig.PORT)
}

void bootstrap()
