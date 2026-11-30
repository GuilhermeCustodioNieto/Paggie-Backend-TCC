import { DecimalTransformer, decimalColumn } from './decimal.transformer';

describe('DecimalTransformer', () => {
  const transformer = new DecimalTransformer();

  it.each([
    ['49.90', 49.9],
    ['0.00', 0],
    ['1234567.89', 1234567.89],
  ])('converte "%s" do banco para número', (raw, expected) => {
    expect(transformer.from(raw)).toBe(expected);
  });

  it.each([null, undefined])('preserva %s', (raw) => {
    expect(transformer.from(raw)).toBe(raw);
  });

  it('grava o valor sem alterar', () => {
    expect(transformer.to(49.9)).toBe(49.9);
  });

  it('decimalColumn monta decimal(10,2) com o transformer', () => {
    expect(decimalColumn({ name: 'preco' })).toMatchObject({
      type: 'decimal',
      precision: 10,
      scale: 2,
      name: 'preco',
      transformer: expect.any(DecimalTransformer) as DecimalTransformer,
    });
  });
});
