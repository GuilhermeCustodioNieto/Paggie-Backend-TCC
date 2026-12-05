import { ConsoleLogger, ConsoleLoggerOptions, LogLevel } from '@nestjs/common';

/**
 * Logs em JSON (uma linha por evento) em produção, para o agregador do
 * provedor; texto colorido em desenvolvimento.
 */
export function loggerOptions(
  env = process.env.NODE_ENV,
): ConsoleLoggerOptions {
  const production = env === 'production';
  const logLevels: LogLevel[] = production
    ? ['error', 'warn', 'log']
    : ['error', 'warn', 'log', 'debug', 'verbose'];
  return { json: production, colors: !production, logLevels };
}

export function createAppLogger(env = process.env.NODE_ENV): ConsoleLogger {
  return new ConsoleLogger(loggerOptions(env));
}
