import { NotFoundException } from '@nestjs/common';
import { AccessLevelService } from './access-level.service';

describe('AccessLevelService', () => {
  it('lista ordenada e 404 para id inexistente', async () => {
    const repo = {
      find: jest.fn().mockResolvedValue([{ id: '1', name: 'COMMON' }]),
      findOne: jest.fn().mockResolvedValue(null),
    };
    const service = new AccessLevelService(repo as never);
    expect(await service.findAll()).toHaveLength(1);
    expect(repo.find).toHaveBeenCalledWith({ order: { id: 'ASC' } });
    await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
  });
});
