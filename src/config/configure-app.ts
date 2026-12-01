import { INestApplication, ValidationPipe } from '@nestjs/common';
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

  app.setGlobalPrefix(API_PREFIX);

  app.enableCors({
    origin: '*', // TODO(E0.4): lista de origens via env [S16]
    credentials: true,
  });

  return app;
}
