import { BadRequestException, NotFoundException } from '@nestjs/common';
import { cnpj, cpf } from 'cpf-cnpj-validator';
import { SellerService } from './seller.service';

describe('SellerService', () => {
  function make(
    opts: {
      user?: object | null;
      sellerByUser?: object | null;
      sellerByDocument?: object | null;
    } = {},
  ) {
    const user = opts.user === undefined ? { id: 'u1' } : opts.user;
    const sellerRepository = {
      findOne: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          'user' in where
            ? (opts.sellerByUser ?? null)
            : (opts.sellerByDocument ?? null),
        ),
      ),
      create: jest.fn((x: object) => ({ id: 's1', ...x })),
      save: jest.fn((x: object) => Promise.resolve(x)),
      delete: jest.fn(),
      preload: jest.fn(),
    };
    const userRepository = { findOne: jest.fn().mockResolvedValue(user) };
    const planRepository = { findOne: jest.fn() };
    const userService = { setAccessLevel: jest.fn() };
    const auth = {
      issueFor: jest
        .fn()
        .mockResolvedValue({ accessToken: 'a', refreshToken: 'r' }),
    };
    const service = new SellerService(
      sellerRepository as never,
      userService as never,
      userRepository as never,
      planRepository as never,
      auth as never,
    );
    return { service, sellerRepository, userService, auth, planRepository };
  }

  describe('newRegister (virar vendedor)', () => {
    const validCpf = cpf.generate();

    it('aceita CPF ou CNPJ com máscara, grava só os dígitos e devolve tokens com o papel novo', async () => {
      const { service, sellerRepository, userService, auth } = make();
      const masked = cpf.format(validCpf);

      const res = await service.newRegister('u1', { document: masked });

      expect(sellerRepository.create).toHaveBeenCalledWith({
        user: { id: 'u1' },
        document: validCpf,
      });
      expect(userService.setAccessLevel).toHaveBeenCalledWith('u1', 'SELLER');
      expect(auth.issueFor).toHaveBeenCalledWith('u1');
      expect(res).toMatchObject({ accessToken: 'a', refreshToken: 'r' });

      await expect(
        make().service.newRegister('u1', { document: cnpj.generate() }),
      ).resolves.toBeDefined();
    });

    it('recusa documento inválido', async () => {
      const { service, sellerRepository } = make();
      await expect(
        service.newRegister('u1', { document: '111.111.111-11' }),
      ).rejects.toThrow(BadRequestException);
      expect(sellerRepository.save).not.toHaveBeenCalled();
    });

    it('recusa quem já é vendedor e documento já usado', async () => {
      await expect(
        make({ sellerByUser: { id: 's0' } }).service.newRegister('u1', {
          document: validCpf,
        }),
      ).rejects.toThrow('Usuário já é um vendedor');
      await expect(
        make({ sellerByDocument: { id: 's0' } }).service.newRegister('u1', {
          document: validCpf,
        }),
      ).rejects.toThrow('Documento já está em uso.');
    });

    it('usuário inexistente é 404', async () => {
      await expect(
        make({ user: null }).service.newRegister('u1', { document: validCpf }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('não permite trocar o usuário do vendedor', async () => {
      const { service, sellerRepository } = make();
      sellerRepository.preload.mockResolvedValue({ id: 's1' });
      await expect(
        service.update('s1', { userId: 'outro' } as never),
      ).rejects.toThrow(BadRequestException);
      expect(sellerRepository.save).not.toHaveBeenCalled();
    });

    it('documento de outro vendedor é recusado', async () => {
      const { service, sellerRepository } = make({
        sellerByDocument: { id: 's2' },
      });
      sellerRepository.preload.mockResolvedValue({ id: 's1' });
      await expect(
        service.update('s1', { document: '123' } as never),
      ).rejects.toThrow('já está em uso');
    });
  });

  it('updatePlan: vendedor ou plano inexistente é 404', async () => {
    const { service, sellerRepository, planRepository } = make();
    sellerRepository.findOne.mockResolvedValueOnce(null);
    await expect(service.updatePlan('s1', 'p1')).rejects.toThrow(
      NotFoundException,
    );
    sellerRepository.findOne.mockResolvedValueOnce({ id: 's1' });
    planRepository.findOne.mockResolvedValueOnce(null);
    await expect(service.updatePlan('s1', 'p1')).rejects.toThrow(
      'Plano com ID p1',
    );
  });

  it('remove inexistente é 404', async () => {
    const { service, sellerRepository } = make();
    sellerRepository.delete.mockResolvedValue({ affected: 0 });
    await expect(service.remove('s1')).rejects.toThrow(NotFoundException);
  });

  it('countByPlan converte a contagem do banco para número', async () => {
    const { service, sellerRepository } = make();
    const qb = {
      leftJoin: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getRawMany: jest
        .fn()
        .mockResolvedValue([{ plan: 'Plano Plus', count: '3' }]),
    };
    Object.assign(sellerRepository, {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    });
    expect(await service.countByPlan()).toEqual([
      { plan: 'Plano Plus', count: 3 },
    ]);
  });
});
