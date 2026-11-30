import { ArgumentsHost, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { HttpExceptionFilter } from './http-exception.filter';

function run(exception: unknown) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url: '/api/teste' }),
    }),
  } as unknown as ArgumentsHost;

  new HttpExceptionFilter().catch(exception, host);

  const [[code]] = status.mock.calls as unknown as [[number]];
  const [[body]] = json.mock.calls as [[{ message: string }]];
  return { code, body };
}

describe('HttpExceptionFilter', () => {
  it('repassa status e mensagem de HttpException', () => {
    const { code, body } = run(new NotFoundException('Não achei'));

    expect(code).toBe(404);
    expect(body).toMatchObject({ statusCode: 404, message: 'Não achei' });
  });

  it('violação de unicidade do PostgreSQL (23505) vira 409', () => {
    const error = new QueryFailedError('INSERT ...', [], {
      code: '23505',
    } as unknown as Error);

    const { code, body } = run(error);

    expect(code).toBe(409);
    expect(body.message).toBe('Registro duplicado');
  });
});
