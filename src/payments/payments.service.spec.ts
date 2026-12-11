import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { OrderStatus, PaymentMethod } from '../orders/entities/order.entity';
import { PaymentStatus } from './entities/payment.entity';
import { CreatePreferenceInput } from './gateway/payment-gateway';
import { mapProviderStatus, PaymentsService } from './payments.service';

describe('mapProviderStatus', () => {
  it.each([
    ['approved', PaymentStatus.APPROVED],
    ['rejected', PaymentStatus.REJECTED],
    ['cancelled', PaymentStatus.CANCELLED],
    ['refunded', PaymentStatus.REFUNDED],
    ['charged_back', PaymentStatus.REFUNDED],
    ['in_process', PaymentStatus.PENDING],
    ['pending', PaymentStatus.PENDING],
  ])('%s → %s', (provider, expected) => {
    expect(mapProviderStatus(provider)).toBe(expected);
  });
});

describe('PaymentsService.checkout', () => {
  const order = (overrides = {}) => ({
    id: 'o1',
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.MERCADO_PAGO,
    totalAmount: 42,
    freight: 12,
    business: { name: 'Loja' },
    items: [
      { produto: { id: 'p1', name: 'Bolo' }, quantidade: 3, precoUnitario: 10 },
    ],
    ...overrides,
  });

  function setup(orders: unknown[], enabled = true) {
    const gateway = {
      enabled,
      createPreference: jest
        .fn()
        .mockResolvedValue({ id: 'pref-1', initPoint: 'https://mp/init' }),
      getPayment: jest.fn(),
    };
    const repos = {
      Order: { find: jest.fn().mockResolvedValue(orders) },
      User: { findOneOrFail: jest.fn().mockResolvedValue({ email: 'a@b.c' }) },
      Payment: { save: jest.fn().mockResolvedValue([]) },
    };
    const dataSource = {
      getRepository: (entity: { name: keyof typeof repos }) =>
        repos[entity.name],
    };
    const config = {
      getOrThrow: () => 'https://paggie.app/',
      get: () => 'https://api.paggie.app',
    };
    const service = new PaymentsService(
      gateway as never,
      dataSource as never,
      {} as never,
      config as never,
    );
    return { service, gateway, repos };
  }

  it('cobra os valores gravados no pedido, frete incluso, com back_urls do site', async () => {
    const { service, gateway, repos } = setup([order()]);

    const session = await service.checkout('u1', ['o1']);

    expect(session).toMatchObject({
      preferenceId: 'pref-1',
      initPoint: 'https://mp/init',
    });
    const [[input]] = gateway.createPreference.mock.calls as [
      [CreatePreferenceInput],
    ];
    expect(input.items).toEqual([
      expect.objectContaining({ quantity: 3, unitPrice: 10 }),
      expect.objectContaining({ quantity: 1, unitPrice: 12 }),
    ]);
    expect(input.externalReference).toBe(session.checkoutId);
    expect(input.backUrls.success).toBe(
      `https://paggie.app/checkout/sucesso?checkout=${session.checkoutId}`,
    );
    expect(input.notificationUrl).toBe(
      'https://api.paggie.app/api/payments/webhook',
    );
    expect(repos.Payment.save).toHaveBeenCalledWith([
      expect.objectContaining({ checkoutId: session.checkoutId, amount: 42 }),
    ]);
  });

  it('sem Mercado Pago configurado → 503', async () => {
    const { service } = setup([order()], false);
    await expect(service.checkout('u1', ['o1'])).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('pedido de outro usuário (não encontrado) → 404', async () => {
    const { service } = setup([]);
    await expect(service.checkout('u1', ['o1'])).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    ['já pago', { status: OrderStatus.PAID }],
    ['combinado pelo WhatsApp', { paymentMethod: PaymentMethod.TO_ARRANGE }],
  ])('pedido %s → 409', async (_case, overrides) => {
    const { service } = setup([order(overrides)]);
    await expect(service.checkout('u1', ['o1'])).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('PaymentsService.publicConfig', () => {
  const make = (enabled: boolean, publicKey?: string) =>
    new PaymentsService(
      { enabled } as never,
      {} as never,
      {} as never,
      { get: () => publicKey } as never,
    );

  it('informa se o Checkout Pro está ativo, com a chave pública', () => {
    expect(make(true, 'APP_USR-pub').publicConfig()).toEqual({
      mercadoPago: true,
      publicKey: 'APP_USR-pub',
    });
  });

  it('desligado: sem chave', () => {
    expect(make(false, 'APP_USR-pub').publicConfig()).toEqual({
      mercadoPago: false,
      publicKey: null,
    });
  });
});
