import { NotFoundException } from '@nestjs/common';
import { CartService } from './cart.service';

describe('CartService', () => {
  function make(cart: object | null) {
    const repo = {
      findOne: jest.fn().mockResolvedValue(cart),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'c-new', ...x })),
      merge: jest.fn((a: object, b: object) => Object.assign(a, b)),
      delete: jest.fn(),
    };
    const userService = {
      findOne: jest.fn().mockResolvedValue({ id: 'u1' }),
    };
    return {
      service: new CartService(repo as never, userService as never),
      repo,
    };
  }

  const product = (over: object = {}) => ({
    id: 'p1',
    name: 'Bolo',
    description: 'd',
    price: '12.50',
    images: [
      { url: 'b.png', position: 2 },
      { url: 'a.png', position: 1 },
    ],
    business: {
      id: 'b1',
      name: 'Doceria',
      logoUrl: null,
      seller: { user: { phone: '+5511999' } },
    },
    ...over,
  });

  it('visão do carrinho: preços numéricos, imagens em ordem, subtotal e total com frete', async () => {
    const { service } = make({
      id: 'c1',
      freight: '10.00',
      items: [
        { id: 'i1', quantity: 2, unitPrice: '12.50', product: product() },
      ],
    });
    const view = await service.getViewByUserId('u1');
    expect(view).toMatchObject({ cartId: 'c1', freight: 10, total: 35 });
    expect(view.items[0]).toMatchObject({
      quantity: 2,
      unitPrice: 12.5,
      subtotal: 25,
      product: {
        price: 12.5,
        images: ['a.png', 'b.png'],
        phone: '+5511999',
      },
    });
  });

  it('sem carrinho devolve um carrinho vazio', async () => {
    const { service } = make(null);
    expect(await service.getViewByUserId('u1')).toEqual({
      cartId: null,
      userId: 'u1',
      freight: 0,
      items: [],
      total: 0,
    });
  });

  it('findOrCreateByUserId cria o carrinho quando falta', async () => {
    const { service, repo } = make(null);
    const cart = await service.findOrCreateByUserId('u1');
    expect(repo.create).toHaveBeenCalledWith({
      user: { id: 'u1' },
      freight: 0,
    });
    expect(cart).toMatchObject({ id: 'c-new' });
  });

  it('update de carrinho inexistente é 404', async () => {
    const { service } = make(null);
    await expect(service.update('x', {})).rejects.toThrow(NotFoundException);
  });
});
