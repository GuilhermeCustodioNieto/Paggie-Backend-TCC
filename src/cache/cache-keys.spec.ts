import { CACHE_PREFIX, generationKey, keyPart, valueKey } from './cache-keys';

describe('cache-keys', () => {
  it('formato paggie:v1:<grupo>:g<geração>:<partes>', () => {
    expect(valueKey('site:abc', '1f', ['render', 'contato'])).toBe(
      `${CACHE_PREFIX}:site:abc:g1f:render:contato`,
    );
    expect(generationKey('site:abc')).toBe('paggie:v1:gen:site:abc');
  });

  it('objetos viram JSON com chaves ordenadas (mesmo filtro = mesma chave)', () => {
    expect(keyPart({ b: 2, a: 1 })).toBe(keyPart({ a: 1, b: 2 }));
  });

  it('texto livre com espaços ou ":" não quebra a chave', () => {
    expect(keyPart('a b')).toBe('"a b"');
    expect(keyPart('')).toBe('""');
  });
});
