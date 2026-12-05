import { ConflictException } from '@nestjs/common';
import { OrderStatus } from './entities/order.entity';
import {
  assertTransition,
  buildWhatsAppUrl,
  CheckoutLine,
  planCheckout,
  toWhatsAppNumber,
} from './checkout-rules';

const business = (id: string, status = 'ACTIVE') => ({
  id,
  name: `Loja ${id}`,
  status,
});

const line = (
  id: string,
  businessId: string,
  quantity: number,
  extra: Partial<CheckoutLine['product']> = {},
): CheckoutLine => ({
  quantity,
  product: {
    id,
    name: `Produto ${id}`,
    price: 10,
    quantity: 5,
    height: null,
    width: null,
    weight: 1,
    business: business(businessId),
    ...extra,
  },
});

describe('planCheckout', () => {
  it('gera um pedido por negócio [B05]', () => {
    const plans = planCheckout(
      [line('p1', 'b1', 1), line('p2', 'b2', 2), line('p3', 'b1', 1)],
      '01001000',
    );

    expect(plans.map((p) => p.businessId)).toEqual(['b1', 'b2']);
    expect(plans[0].lines.map((l) => l.product.id)).toEqual(['p1', 'p3']);
  });

  it('calcula produtos, frete e total de cada envio no servidor', () => {
    const [plan] = planCheckout([line('p1', 'b1', 2)], '01001000');

    expect(plan.productsTotal).toBe(20);
    expect(plan.freight).toBe(22); // 12 + 2 kg × 5
    expect(plan.totalAmount).toBe(42);
  });

  it('usa o preço atual do produto', () => {
    const [plan] = planCheckout(
      [line('p1', 'b1', 1, { price: 99.9 })],
      '01001000',
    );
    expect(plan.productsTotal).toBe(99.9);
  });

  it('recusa quantidade maior que o estoque [B06]', () => {
    expect(() =>
      planCheckout([line('p1', 'b1', 6, { quantity: 5 })], '01001000'),
    ).toThrow(
      new ConflictException(
        'Estoque insuficiente para Produto p1 (disponível: 5)',
      ),
    );
  });

  it('soma o mesmo produto repetido antes de conferir o estoque', () => {
    expect(() =>
      planCheckout([line('p1', 'b1', 3), line('p1', 'b1', 3)], '01001000'),
    ).toThrow(ConflictException);
  });

  it('não vende produto de loja bloqueada', () => {
    expect(() =>
      planCheckout(
        [
          {
            ...line('p1', 'b1', 1),
            product: {
              ...line('p1', 'b1', 1).product,
              business: business('b1', 'BLOCKED'),
            },
          },
        ],
        '01001000',
      ),
    ).toThrow(ConflictException);
  });
});

describe('assertTransition', () => {
  it.each([
    [OrderStatus.PENDING, OrderStatus.PAID],
    [OrderStatus.PENDING, OrderStatus.CANCELLED],
    [OrderStatus.PAID, OrderStatus.SHIPPED],
    [OrderStatus.PAID, OrderStatus.CANCELLED],
    [OrderStatus.SHIPPED, OrderStatus.DELIVERED],
    [OrderStatus.PAID, OrderStatus.PAID],
  ])('permite %s → %s', (from, to) => {
    expect(() => assertTransition(from, to)).not.toThrow();
  });

  it.each([
    [OrderStatus.PENDING, OrderStatus.SHIPPED],
    [OrderStatus.PENDING, OrderStatus.DELIVERED],
    [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
    [OrderStatus.DELIVERED, OrderStatus.PENDING],
    [OrderStatus.CANCELLED, OrderStatus.PAID],
  ])('recusa %s → %s', (from, to) => {
    expect(() => assertTransition(from, to)).toThrow(ConflictException);
  });
});

describe('WhatsApp', () => {
  it.each([
    ['(11) 98765-4321', '5511987654321'],
    ['1133334444', '551133334444'],
    ['+55 11 98765-4321', '5511987654321'],
    ['123', null],
    [null, null],
  ])('normaliza %s → %s', (phone, expected) => {
    expect(toWhatsAppNumber(phone)).toBe(expected);
  });

  it('monta o link com o resumo do pedido', () => {
    const url = buildWhatsAppUrl('11987654321', {
      id: 'abcdef12-0000',
      items: [{ name: 'Bolo', quantity: 2, unitPrice: 10 }],
      freight: 12,
      totalAmount: 32,
    })!;

    expect(url.startsWith('https://wa.me/5511987654321?text=')).toBe(true);
    const text = decodeURIComponent(url.split('text=')[1]);
    expect(text).toContain('#abcdef12');
    expect(text).toContain('2x Bolo');
    expect(text).toMatch(/Total: R\$\s32,00/);
  });

  it('sem telefone válido não há link', () => {
    expect(
      buildWhatsAppUrl('', { id: 'x', items: [], freight: 0, totalAmount: 0 }),
    ).toBeNull();
  });
});
