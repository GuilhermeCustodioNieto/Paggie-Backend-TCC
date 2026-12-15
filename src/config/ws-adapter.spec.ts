import { IoAdapter } from '@nestjs/platform-socket.io';
import type { INestApplicationContext } from '@nestjs/common';
import { CorsIoAdapter, SOCKET_PATH } from './ws-adapter';

describe('CorsIoAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  it('usa o path da API, sem exigir barra final, e só as origens do CORS', () => {
    const create = jest
      .spyOn(IoAdapter.prototype, 'createIOServer')
      .mockReturnValue({});
    const adapter = new CorsIoAdapter(
      {} as INestApplicationContext,
      'https://paggie.app',
    );
    adapter.createIOServer(0, {} as never);

    const options = create.mock.calls[0][1] as {
      path: string;
      addTrailingSlash: boolean;
      cors: {
        origin: (
          o: string | undefined,
          cb: (e: null, ok?: boolean) => void,
        ) => void;
      };
    };
    expect(options.path).toBe(SOCKET_PATH);
    expect(options.addTrailingSlash).toBe(false);
    const allowed = (origin?: string) => {
      let ok: boolean | undefined;
      options.cors.origin(origin, (_e, v) => (ok = v));
      return ok;
    };
    expect(allowed('https://paggie.app')).toBe(true);
    expect(allowed('https://evil.test')).toBe(false);
    expect(allowed(undefined)).toBe(true);
  });
});
