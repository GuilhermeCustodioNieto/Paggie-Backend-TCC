import { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { parseCorsOrigins } from './cors';

/**
 * Caminho do socket.io sob o mesmo prefixo da API (proxy do front / Render).
 * Sem barra final: o Next redireciona `/api/socket.io/` (308) e o proxy quebrava.
 */
export const SOCKET_PATH = '/api/socket.io';

/** socket.io com as mesmas origens do CORS HTTP [S16]. */
export class CorsIoAdapter extends IoAdapter {
  private readonly allowed: Set<string>;

  constructor(app: INestApplicationContext, corsOrigins: string | undefined) {
    super(app);
    this.allowed = new Set(parseCorsOrigins(corsOrigins));
  }

  createIOServer(port: number, options?: ServerOptions): unknown {
    return super.createIOServer(port, {
      ...options,
      path: SOCKET_PATH,
      addTrailingSlash: false,
      cors: {
        origin: (
          origin: string | undefined,
          cb: (e: Error | null, ok?: boolean) => void,
        ) => cb(null, !origin || this.allowed.has(origin)),
      },
    });
  }
}
