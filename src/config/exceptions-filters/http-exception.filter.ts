import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';

export const INTERNAL_ERROR_MESSAGE = 'Erro interno do servidor';

/** Erros do PostgreSQL que viram resposta de cliente (sem detalhes do banco). */
const DATABASE_ERRORS: Record<string, { status: number; message: string }> = {
  '23505': { status: HttpStatus.CONFLICT, message: 'Registro duplicado' },
  // FK: apagar algo ainda referenciado (ex.: produto já vendido) ou apontar para inexistente.
  '23503': {
    status: HttpStatus.CONFLICT,
    message: 'Registro vinculado a outros dados',
  },
  '22P02': {
    status: HttpStatus.BAD_REQUEST,
    message: 'Identificador inválido',
  },
};

/**
 * Formato único de erro da API. Erros que não são `HttpException` nunca
 * expõem a mensagem original (SQL, stack, nomes de tabela): o cliente recebe
 * uma mensagem genérica e o detalhe vai só para o log do servidor [S17].
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string = INTERNAL_ERROR_MESSAGE;
    let details: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null && 'message' in res) {
        const m = (res as { message: unknown }).message;
        message = Array.isArray(m) ? m.join(', ') : String(m);
        details = pickDetails(res as Record<string, unknown>);
      }
    } else {
      const code =
        exception && typeof exception === 'object'
          ? (exception as { code?: unknown }).code
          : undefined;
      const known =
        typeof code === 'string' ? DATABASE_ERRORS[code] : undefined;
      if (known) {
        ({ status, message } = known);
      } else {
        this.logger.error(
          `${request.method} ${request.url}`,
          exception instanceof Error ? exception.stack : String(exception),
        );
      }
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
      ...details,
    });
  }
}

/**
 * Campos extras que o front usa (só de HttpException lançada pela própria
 * API, nunca de erro do banco): código de negócio, versão atual da página
 * no conflito do editor e limites do plano.
 */
const DETAIL_FIELDS = ['code', 'currentVersion', 'limits'] as const;

function pickDetails(res: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    DETAIL_FIELDS.filter((k) => res[k] !== undefined).map((k) => [k, res[k]]),
  );
}
