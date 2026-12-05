import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import {
  HttpExceptionFilter,
  INTERNAL_ERROR_MESSAGE,
} from './http-exception.filter';

function run(exception: unknown) {
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ url: '/api/teste', method: 'GET' }),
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

  it('repassa só os campos extras conhecidos (code, currentVersion, limits)', () => {
    const { body } = run(
      new ConflictException({
        message: 'Página alterada',
        currentVersion: 4,
        code: 'STALE',
        internal: 'não vaza',
      }),
    );

    expect(body).toMatchObject({
      message: 'Página alterada',
      currentVersion: 4,
      code: 'STALE',
    });
    expect(body).not.toHaveProperty('internal');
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

describe('HttpExceptionFilter — erros internos (S17)', () => {
  let logError: jest.SpyInstance;
  beforeEach(() => {
    logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('não devolve a mensagem de erro do banco nem de Error genérico', () => {
    const sqlError = new QueryFailedError(
      'SELECT * FROM tb_users',
      [],
      new Error('relation "tb_users" does not exist'),
    );
    for (const error of [sqlError, new Error('segredo interno'), 'texto']) {
      const { code, body } = run(error);
      expect(code).toBe(500);
      expect(body.message).toBe(INTERNAL_ERROR_MESSAGE);
    }
    expect(logError).toHaveBeenCalledTimes(3);
  });

  it('UUID inválido no banco (22P02) vira 400', () => {
    const error = new QueryFailedError('SELECT', [], {
      code: '22P02',
    } as unknown as Error);
    expect(run(error)).toMatchObject({
      code: 400,
      body: { message: 'Identificador inválido' },
    });
  });

  it('junta mensagens de validação', () => {
    const { body } = run(new BadRequestException(['a inválido', 'b inválido']));
    expect(body.message).toBe('a inválido, b inválido');
  });
});
