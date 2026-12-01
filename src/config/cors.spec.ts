import { buildCorsOptions, parseCorsOrigins } from './cors';

type OriginFn = (
  origin: string | undefined,
  cb: (err: Error | null, allow?: boolean) => void,
) => void;

const allows = (value: string | undefined, origin: string | undefined) => {
  let result: boolean | undefined;
  (buildCorsOptions(value).origin as OriginFn)(origin, (_e, allow) => {
    result = allow;
  });
  return result;
};

describe('CORS', () => {
  it('lê a lista separada por vírgula, sem barra final', () => {
    expect(parseCorsOrigins(' https://a.com/, https://b.com ,,')).toEqual([
      'https://a.com',
      'https://b.com',
    ]);
    expect(parseCorsOrigins(undefined)).toEqual([]);
  });

  it('libera só origens da lista e requisições sem Origin', () => {
    const list = 'https://paggie.com.br,http://localhost:3000';
    expect(allows(list, 'https://paggie.com.br')).toBe(true);
    expect(allows(list, 'https://evil.com')).toBe(false);
    expect(allows(list, undefined)).toBe(true);
    expect(allows(undefined, 'https://paggie.com.br')).toBe(false);
  });

  it('não usa credenciais com origem coringa', () => {
    expect(buildCorsOptions('*').credentials).toBe(false);
    expect(allows('*', 'https://evil.com')).toBe(false);
  });
});
