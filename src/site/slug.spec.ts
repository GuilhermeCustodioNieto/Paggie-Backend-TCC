import { isReservedSlug, slugify, slugProblem, uniqueSlug } from './slug';

describe('slugify', () => {
  it.each([
    ['Café da Maria!', 'cafe-da-maria'],
    ['  Açaí & Cia  ', 'acai-cia'],
    ['LOJA 2025', 'loja-2025'],
    ['---', ''],
    ['Pão de Queijo — Mineiro', 'pao-de-queijo-mineiro'],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it('corta em 63 caracteres sem terminar em hífen', () => {
    const slug = slugify(`${'a'.repeat(62)} b`);
    expect(slug.length).toBeLessThanOrEqual(63);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('slugProblem', () => {
  it.each(['cafe', 'loja-2', 'a'])('aceita %s', (slug) => {
    expect(slugProblem(slug)).toBeNull();
  });

  it.each(['Cafe', '-loja', 'loja-', 'loja_1', 'a'.repeat(64), ''])(
    'recusa formato %s',
    (slug) => {
      expect(slugProblem(slug)).toMatch(/letras minúsculas/);
    },
  );

  it.each(['home', 'login', 'api', 'www', 'admin', 'cart', 'web-builder'])(
    'recusa reservado %s [F06]',
    (slug) => {
      expect(isReservedSlug(slug)).toBe(true);
      expect(slugProblem(slug)).toBe('Este endereço é reservado');
    },
  );
});

describe('uniqueSlug', () => {
  const taken =
    (...slugs: string[]) =>
    (s: string) =>
      Promise.resolve(slugs.includes(s));

  it('usa o nome quando livre', async () => {
    expect(await uniqueSlug('Café da Maria', taken())).toBe('cafe-da-maria');
  });

  it('colisão → sufixo numérico [B04]', async () => {
    expect(await uniqueSlug('Loja', taken('loja', 'loja-2'))).toBe('loja-3');
  });

  it('nome reservado ganha sufixo', async () => {
    expect(await uniqueSlug('Home', taken())).toBe('home-2');
  });

  it('nome sem letras usa o padrão', async () => {
    expect(await uniqueSlug('!!!', taken())).toBe('site');
  });
});
