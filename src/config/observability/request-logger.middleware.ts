import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { requestMetrics } from './request-metrics';

const REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Uma linha por requisição: id, método, rota, status e duração. Aceita o
 * `x-request-id` do proxy (Render/Vercel) e o devolve na resposta, para
 * cruzar logs do front e da API. Nunca registra corpo, query ou headers
 * (podem ter senha, token ou dado pessoal).
 */
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header('x-request-id');
    const id = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('x-request-id', id);
    const started = process.hrtime.bigint();

    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      requestMetrics.record(ms, res.statusCode);
      const path = (req.originalUrl ?? req.url).split('?')[0];
      const line = `${req.method} ${path} ${res.statusCode} ${ms.toFixed(1)}ms id=${id}`;
      if (res.statusCode >= 500) this.logger.error(line);
      else if (res.statusCode >= 400) this.logger.warn(line);
      else this.logger.log(line);
    });
    next();
  }
}
