import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { RequestLoggerMiddleware } from './request-logger.middleware';

function run(status: number, url = '/api/users/login?email=a@b.c') {
  const req = {
    header: () => undefined,
    method: 'POST',
    originalUrl: url,
  } as never;
  const res = Object.assign(new EventEmitter(), {
    statusCode: status,
    setHeader: jest.fn(),
  });
  const next = jest.fn();
  new RequestLoggerMiddleware().use(req, res as never, next);
  res.emit('finish');
  return { next };
}

describe('RequestLoggerMiddleware', () => {
  afterEach(() => jest.restoreAllMocks());

  it('loga método, rota sem query, status e duração', () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const { next } = run(200);
    expect(next).toHaveBeenCalled();
    const line = log.mock.calls[0][0] as string;
    expect(line).toMatch(/^POST \/api\/users\/login 200 \d+\.\dms id=/);
    expect(line).not.toContain('email');
  });

  it.each([
    [404, 'warn'],
    [503, 'error'],
  ] as const)('status %d vira %s', (status, level) => {
    const spy = jest.spyOn(Logger.prototype, level).mockImplementation();
    run(status);
    expect(spy).toHaveBeenCalled();
  });
});
