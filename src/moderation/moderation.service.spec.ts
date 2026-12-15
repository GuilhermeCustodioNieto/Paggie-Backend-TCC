import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BusinessReport } from '../business-report/entities/business-report.entity';
import { Business } from '../business/entities/business.entity';
import { Status } from '../user/entities/status';
import { ModerationService } from './moderation.service';
import { ReportStatus } from './report-status';

describe('ModerationService', () => {
  function make(repos: Record<string, Record<string, jest.Mock>> = {}) {
    const manager = { findOne: jest.fn(), update: jest.fn() };
    const dataSource = {
      getRepository: jest.fn(
        (entity: { name: string }) => repos[entity.name] ?? {},
      ),
      transaction: jest.fn((fn: (m: typeof manager) => unknown) => fn(manager)),
    };
    const invalidator = { siteOfBusiness: jest.fn(), products: jest.fn() };
    const cache = { invalidate: jest.fn() };
    const service = new ModerationService(
      dataSource as never,
      invalidator as never,
      cache as never,
    );
    return { service, manager, invalidator, cache };
  }

  const report = () =>
    Object.assign(new BusinessReport(), {
      id: 'r1',
      business: { id: 'b1' },
    });

  it('resolver com bloqueio bloqueia a loja e invalida vitrine e site', async () => {
    const { service, manager, invalidator } = make();
    manager.findOne.mockResolvedValue(report());

    await service.resolve('business', 'r1', {
      decision: ReportStatus.RESOLVED,
      response: 'Loja bloqueada',
      blockBusiness: true,
    });

    expect(manager.update).toHaveBeenCalledWith(
      BusinessReport,
      'r1',
      expect.objectContaining({
        status: ReportStatus.RESOLVED,
        response: 'Loja bloqueada',
      }),
    );
    expect(manager.update).toHaveBeenCalledWith(Business, 'b1', {
      status: Status.BLOCKED,
    });
    expect(invalidator.siteOfBusiness).toHaveBeenCalledWith('b1');
  });

  it('arquivar a denúncia não bloqueia nada', async () => {
    const { service, manager, invalidator } = make();
    manager.findOne.mockResolvedValue(report());
    const dismissed = Object.values(ReportStatus).find(
      (s) => s !== ReportStatus.RESOLVED && s !== ReportStatus.OPEN,
    )!;
    await service.resolve('business', 'r1', {
      decision: dismissed,
      blockBusiness: true,
    });
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(invalidator.siteOfBusiness).not.toHaveBeenCalled();
  });

  it('denúncia inexistente é 404', async () => {
    const { service, manager } = make();
    manager.findOne.mockResolvedValue(null);
    await expect(
      service.resolve('product', 'x', { decision: ReportStatus.RESOLVED }),
    ).rejects.toThrow(NotFoundException);
  });

  it('admin não altera o próprio status nem o de outro admin', async () => {
    const users = {
      findOneBy: jest
        .fn()
        .mockResolvedValue({ id: 'a2', accessLevel: { name: 'ADMIN' } }),
      update: jest.fn(),
    };
    const { service } = make({ User: users });
    await expect(
      service.setUserStatus('a1', Status.BLOCKED, 'a1'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.setUserStatus('a2', Status.BLOCKED, 'a1'),
    ).rejects.toThrow('Administradores');
    expect(users.update).not.toHaveBeenCalled();
  });

  it('status de loja inexistente é 404; existente invalida caches', async () => {
    const businesses = {
      update: jest
        .fn()
        .mockResolvedValueOnce({ affected: 0 })
        .mockResolvedValueOnce({ affected: 1 }),
    };
    const { service, cache } = make({ Business: businesses });
    await expect(service.setBusinessStatus('x', Status.ACTIVE)).rejects.toThrow(
      NotFoundException,
    );
    await service.setBusinessStatus('b1', Status.ACTIVE);
    expect(cache.invalidate).toHaveBeenCalled();
  });
});
