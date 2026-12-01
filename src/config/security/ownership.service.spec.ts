import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthUser } from './auth-user';
import { OwnershipService } from './ownership.service';

const user = (
  sub: string,
  accessLevel: AuthUser['accessLevel'] = 'COMMON',
): AuthUser => ({
  sub,
  accessLevel,
  status: 'ACTIVE',
  typ: 'access',
});

function serviceReturning(owner: string | null | undefined) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    getRawOne: jest
      .fn()
      .mockResolvedValue(owner === undefined ? undefined : { ownerId: owner }),
  };
  const dataSource = { createQueryBuilder: jest.fn(() => qb) };
  return { service: new OwnershipService(dataSource as never), qb, dataSource };
}

const ID = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0001';

describe('OwnershipService', () => {
  it('monta o caminho de joins até o usuário dono', async () => {
    const { service, qb } = serviceReturning('u1');
    await expect(service.ownerOf('component', ID)).resolves.toBe('u1');
    expect(
      qb.leftJoin.mock.calls.map((c: unknown[]) => c[0] as string),
    ).toEqual(['r0.page', 'r1.site', 'r2.business', 'r3.seller', 'r4.user']);
    expect(qb.select).toHaveBeenCalledWith('r5.id', 'ownerId');
  });

  it('o próprio usuário não precisa de join', async () => {
    const { service, qb } = serviceReturning(ID);
    await service.ownerOf('user', ID);
    expect(qb.leftJoin).not.toHaveBeenCalled();
    expect(qb.select).toHaveBeenCalledWith('r0.id', 'ownerId');
  });

  it('ID que não é UUID nem número é tratado como inexistente (sem consulta)', async () => {
    const { service, dataSource } = serviceReturning('u1');
    await expect(
      service.ownerOf('product', "1' OR 1=1"),
    ).resolves.toBeUndefined();
    expect(dataSource.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('assert: dono passa, outro usuário 403, inexistente 404, ADMIN passa', async () => {
    await expect(
      serviceReturning('u1').service.assert(user('u1'), 'product', ID),
    ).resolves.toBeUndefined();
    await expect(
      serviceReturning('u1').service.assert(user('u2'), 'product', ID),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      serviceReturning(undefined).service.assert(user('u1'), 'product', ID),
    ).rejects.toThrow(NotFoundException);
    await expect(
      serviceReturning('u1').service.assert(user('x', 'ADMIN'), 'product', ID),
    ).resolves.toBeUndefined();
  });

  it('assert: recurso sem dono só para ADMIN', async () => {
    await expect(
      serviceReturning(null).service.assert(user('u1'), 'product', ID),
    ).rejects.toThrow(ForbiddenException);
  });

  it('assertAny aceita qualquer um dos donos', async () => {
    const { service } = serviceReturning('u1');
    const owners: Record<string, string> = {
      order: 'buyer',
      orderSeller: 'seller',
    };
    jest
      .spyOn(service, 'ownerOf')
      .mockImplementation((r) => Promise.resolve(owners[r]));
    await expect(
      service.assertAny(user('seller'), [
        ['order', ID],
        ['orderSeller', ID],
      ]),
    ).resolves.toBeUndefined();
    await expect(
      service.assertAny(user('buyer'), [
        ['order', ID],
        ['orderSeller', ID],
      ]),
    ).resolves.toBeUndefined();
    await expect(
      service.assertAny(user('x'), [
        ['order', ID],
        ['orderSeller', ID],
      ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('assertSelf', () => {
    const { service } = serviceReturning('u1');
    expect(() => service.assertSelf(user('u1'), 'u1')).not.toThrow();
    expect(() => service.assertSelf(user('a', 'ADMIN'), 'u1')).not.toThrow();
    expect(() => service.assertSelf(user('u2'), 'u1')).toThrow(
      ForbiddenException,
    );
  });
});
