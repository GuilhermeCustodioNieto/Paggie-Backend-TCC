import {
  estimateDays,
  FREIGHT_RULES,
  quoteFreight,
} from './freight-calculator';

const product = (height: number, width: number, weight: number) => ({
  id: 'p',
  height,
  width,
  weight,
});

describe('quoteFreight', () => {
  it('usa altura, largura e peso da entidade (antes sempre dava só a taxa base) [B07]', () => {
    const quote = quoteFreight('01001000', [
      { product: product(10, 20, 2), quantity: 1 },
    ]);

    // 12 + 2 kg × 5 + 200 cm² × 0,0002
    expect(quote.price).toBe(22.04);
    expect(quote.price).toBeGreaterThan(FREIGHT_RULES.baseFee);
    expect(quote.totalWeightKg).toBe(2);
  });

  it('multiplica pela quantidade', () => {
    const one = quoteFreight('01001000', [
      { product: product(10, 10, 1), quantity: 1 },
    ]);
    const three = quoteFreight('01001000', [
      { product: product(10, 10, 1), quantity: 3 },
    ]);

    expect(three.totalWeightKg).toBe(3);
    expect(three.price - FREIGHT_RULES.baseFee).toBeCloseTo(
      3 * (one.price - FREIGHT_RULES.baseFee),
      2,
    );
  });

  it('produto sem medidas paga só a taxa base', () => {
    expect(
      quoteFreight('01001000', [
        {
          product: { id: 'p', height: null, width: null, weight: null },
          quantity: 2,
        },
      ]).price,
    ).toBe(FREIGHT_RULES.baseFee);
  });

  it.each([
    ['01001000', 3],
    ['30140071', 5],
    ['69000000', 5],
    ['70000000', 8],
  ])('prazo para o CEP %s é %i dias', (cep, days) => {
    expect(estimateDays(cep)).toBe(days);
  });
});
