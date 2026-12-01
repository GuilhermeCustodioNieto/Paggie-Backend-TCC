import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

/** Origens permitidas: `CORS_ORIGINS` separado por vírgula [S16]. */
export function parseCorsOrigins(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function buildCorsOptions(value: string | undefined): CorsOptions {
  const allowed = new Set(parseCorsOrigins(value));
  return {
    // Sem lista = nenhuma origem cruzada (o front usa o proxy same-origin do Next).
    origin: (origin, callback) => {
      callback(null, !origin || allowed.has(origin));
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  };
}
