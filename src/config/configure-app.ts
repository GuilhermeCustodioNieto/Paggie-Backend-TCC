import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { HttpExceptionFilter } from './exceptions-filters/http-exception.filter';
import { JwtAuthGuard } from './security/JwtAuthGuard';
import { RolesGuard } from './security/RolesGuard';

export const API_PREFIX = 'api';

/**
 * Configuração global da aplicação, compartilhada entre `main.ts` e os testes
 * de integração — os testes sobem a API exatamente como em produção.
 */
export function configureApp(app: INestApplication): INestApplication {
  const reflector = app.get(Reflector);
  const jwtService = app.get(JwtService);

  // TODO(E0.2): unificar em APP_GUARD (Jwt → Status → Roles) e remover daqui [B02]
  app.useGlobalGuards(
    new JwtAuthGuard(jwtService, reflector),
    new RolesGuard(jwtService, reflector),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  app.setGlobalPrefix(API_PREFIX);

  app.enableCors({
    origin: '*', // TODO(E0.4): lista de origens via env [S16]
    credentials: true,
  });

  return app;
}
