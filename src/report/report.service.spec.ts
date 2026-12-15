import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReviewService } from '../review/review.service';
import { ReportService } from './report.service';

/** Denúncia e avaliação de produto têm a mesma regra: só quem comprou. */
describe.each([
  ['ReportService', ReportService, { productId: 'p1', reason: 'falso' }],
  ['ReviewService', ReviewService, { productId: 'p1', rate: 5, comment: 'ok' }],
])('%s.create', (_name, Service, dto) => {
  function make(opts: {
    user?: object | null;
    product?: object | null;
    purchased?: boolean;
  }) {
    const repo = {
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve({ id: 'r1', ...x })),
    };
    const productRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(
          opts.product === undefined ? { id: 'p1' } : opts.product,
        ),
    };
    const qb = {
      innerJoin: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getExists: jest.fn().mockResolvedValue(opts.purchased ?? true),
    };
    const orderItemRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) };
    const userRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue(opts.user === undefined ? { id: 'u1' } : opts.user),
    };
    const service = new Service(
      repo as never,
      productRepo as never,
      {} as never,
      orderItemRepo as never,
      userRepo as never,
    );
    return { service, repo, qb };
  }

  it('quem comprou o produto pode registrar; a compra é do usuário do token', async () => {
    const { service, repo, qb } = make({});
    await service.create('u1', dto as never);
    expect(qb.where).toHaveBeenCalledWith('order.user_id = :userId', {
      userId: 'u1',
    });
    expect(repo.save).toHaveBeenCalled();
  });

  it('quem não comprou recebe 403', async () => {
    const { service, repo } = make({ purchased: false });
    await expect(service.create('u1', dto as never)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('usuário ou produto inexistente é 404', async () => {
    await expect(
      make({ user: null }).service.create('u1', dto as never),
    ).rejects.toThrow(NotFoundException);
    await expect(
      make({ product: null }).service.create('u1', dto as never),
    ).rejects.toThrow('Produto não encontrado');
  });
});
