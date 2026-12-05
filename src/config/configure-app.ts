import {
  ClassSerializerInterceptor,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import helmet from 'helmet';
import { buildCorsOptions } from './cors';
import { CorsIoAdapter } from './ws-adapter';
import { HttpExceptionFilter } from './exceptions-filters/http-exception.filter';

export const API_PREFIX = 'api';

/**
 * Configuração global da aplicação, compartilhada entre `main.ts` e os testes
 * de integração — os testes sobem a API exatamente como em produção.
 */
export function configureApp(app: INestApplication): INestApplication {
  // Guards globais ficam no AppModule (APP_GUARD): Jwt → Status → Roles.

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // Aplica @Exclude() das entidades (ex.: password) em toda resposta [S09].
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  app.use(helmet());

  app.setGlobalPrefix(API_PREFIX);

  const corsOrigins = app.get(ConfigService).get<string>('CORS_ORIGINS');
  app.enableCors(buildCorsOptions(corsOrigins));
  app.useWebSocketAdapter(new CorsIoAdapter(app, corsOrigins));

  return app;
}
