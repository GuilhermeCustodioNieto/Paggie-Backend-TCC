import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response, Request } from 'express';

// cria uma anotação @UseFilters(new HttpExceptionFilter()) para que o sistema lance os erros certos caso alguma coisa dê errado no sistema

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null && 'message' in res) {
        const m = (res as any).message;
        message = Array.isArray(m) ? m.join(', ') : m;
      }
    } else if (exception && typeof exception === 'object') {
      const errObj = exception as Record<string, any>;

      // 23505 = unique_violation no PostgreSQL
      if (errObj.code === '23505') {
        status = HttpStatus.CONFLICT;
        message = 'Registro duplicado';
      } else if (errObj.message) {
        message = errObj.message;
      }
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
    });
  }
}
