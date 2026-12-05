import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './config/configure-app';
import { createAppLogger } from './config/observability/logger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: createAppLogger(),
  });
  const config = app.get(ConfigService);

  const trustProxy = config.get<number>('TRUST_PROXY');
  if (trustProxy) app.set('trust proxy', trustProxy);

  configureApp(app);
  app.enableShutdownHooks();

  const production = config.get<string>('NODE_ENV') === 'production';
  if (config.get<boolean>('SWAGGER_ENABLED') ?? !production) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Paggie API')
      .setDescription('API do Paggie')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Insira o token JWT no formato Bearer <token> para autenticação',
          name: 'Authorization',
          in: 'header',
        },
        'access-token',
      )
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api-docs', app, document);
  }

  // Uma porta só: PORT (provedor) ou APP_PORT (local) [B17].
  const port =
    config.get<number>('PORT') ?? config.get<number>('APP_PORT') ?? 3333;
  await app.listen(port, '0.0.0.0');
}
void bootstrap();
