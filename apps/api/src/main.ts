import { NestFactory } from '@nestjs/core'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import { cleanupOpenApiDoc } from 'nestjs-zod'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)

  app.enableCors({ origin: true })

  const config = new DocumentBuilder()
    .setTitle('Seatly API')
    .setDescription('API cho monorepo scaffold của Seatly.')
    .setVersion('0.0.0')
    .build()

  const document = SwaggerModule.createDocument(app, config)
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document))

  await app.listen(process.env.PORT ?? 8080)
}

void bootstrap()
