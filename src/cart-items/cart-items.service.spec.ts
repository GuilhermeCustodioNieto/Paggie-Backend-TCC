import { NotFoundException } from '@nestjs/common';
import { CartItemsService } from './cart-items.service';

describe('CartItemsService', () => {
  function make(opts: {
    item?: { id: string; quantity: number; unitPrice: number } | null;
    cart?: object | null;
    product?: object | null;
    user?: object | null;
  }) {
    const cartItemRepo = {
      findOne: jest.fn().mockResolvedValue(opts.item ?? null),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve(x)),
      delete: jest.fn(),
    };
    const cartRepo = {
      findOne: jest.fn().mockResolvedValue(opts.cart ?? null),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'c-new', ...x })),
    };
    const productRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          opts.product === undefined
            ? { id: 'p1', price: '9.90' }
            : opts.product,
        ),
    };
    const userRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(opts.user === undefined ? { id: 'u1' } : opts.user),
    };
    const service = new CartItemsService(
      cartItemRepo as never,
      cartRepo as never,
      productRepo as never,
      userRepo as never,
    );
    return { service, cartItemRepo, cartRepo };
  }

  const dto = { userId: 'u1', productId: 'p1', quantity: 2 };

  it('produto já no carrinho soma a quantidade e atualiza o preço', async () => {
    const item = { id: 'i1', quantity: 1, unitPrice: 5 };
    const { service, cartItemRepo } = make({ item, cart: { id: 'c1' } });
    await service.create(dto);
    expect(cartItemRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'i1', quantity: 3, unitPrice: 9.9 }),
    );
  });

  it('sem carrinho, cria um e adiciona o item', async () => {
    const { service, cartRepo, cartItemRepo } = make({ cart: null });
    await service.create(dto);
    expect(cartRepo.save).toHaveBeenCalled();
    expect(cartItemRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        cart: expect.objectContaining({ id: 'c-new' }) as unknown,
        quantity: 2,
        unitPrice: 9.9,
      }),
    );
  });

  it('usuário ou produto inexistente é 404', async () => {
    await expect(make({ user: null }).service.create(dto)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      make({ cart: { id: 'c1' }, product: null }).service.create(dto),
    ).rejects.toThrow('Produto não encontrado');
  });

  it('quantidade zero remove o item', async () => {
    const { service, cartItemRepo } = make({
      item: { id: 'i1', quantity: 3, unitPrice: 1 },
    });
    expect(await service.update('i1', { quantity: 0 })).toEqual({
      deleted: true,
    });
    expect(cartItemRepo.delete).toHaveBeenCalledWith({ id: 'i1' });
  });

  it('update de item inexistente é 404', async () => {
    await expect(
      make({ item: null }).service.update('x', { quantity: 1 }),
    ).rejects.toThrow(NotFoundException);
  });
});
