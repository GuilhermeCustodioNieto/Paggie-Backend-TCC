import { ConflictException, NotFoundException } from '@nestjs/common';
import { BusinessReportService } from './business-report.service';

describe('BusinessReportService', () => {
  function make(existing: object | null) {
    const repo = {
      findOne: jest.fn().mockResolvedValue(existing),
      findOneBy: jest.fn().mockResolvedValue(null),
      create: jest.fn((x: object) => x),
      save: jest.fn((x: object) => Promise.resolve(x)),
      delete: jest.fn(),
    };
    return { service: new BusinessReportService(repo as never), repo };
  }

  const dto = { authorId: 'u1', businessId: 'b1', description: 'golpe' };

  it('uma denúncia por loja e autor (409, antes 500)', async () => {
    const { service, repo } = make({ id: 'r0' });
    await expect(service.create(dto as never)).rejects.toThrow(
      ConflictException,
    );
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('grava com autor, loja e data', async () => {
    const { service, repo } = make(null);
    await service.create(dto as never);
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        author: { id: 'u1' },
        business: { id: 'b1' },
        date: expect.any(Date) as unknown,
      }),
    );
  });

  it('inexistente é 404', async () => {
    const { service } = make(null);
    await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
  });
});
