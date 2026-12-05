import { ForbiddenException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PlanLimitsService } from './plan-limits.service';

function service(rows: unknown[][]) {
  const query = jest.fn();
  rows.forEach((r) => query.mockResolvedValueOnce(r));
  return new PlanLimitsService({ query } as unknown as DataSource);
}

const plan = (componentsLimit: number | null) => ({
  name: 'Plano Gratuito',
  pagesLimit: 3,
  componentsLimit,
  templatesLimit: 1,
});

describe('PlanLimitsService.assertComponents', () => {
  it('passa dentro do limite', async () => {
    const s = service([[{ site_id: 's', count: '2' }], [plan(10)]]);
    await expect(s.assertComponents('p', 10)).resolves.toBeUndefined();
  });

  it('recusa crescer além do limite com código PLAN_LIMIT', async () => {
    const s = service([[{ site_id: 's', count: '10' }], [plan(10)]]);
    const error = await s.assertComponents('p', 11).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: 'PLAN_LIMIT',
    });
  });

  it('depois de um downgrade, salvar sem crescer (ou reduzindo) continua permitido', async () => {
    const s = service([[{ site_id: 's', count: '15' }], [plan(10)]]);
    await expect(s.assertComponents('p', 14)).resolves.toBeUndefined();
  });

  it('limite nulo = ilimitado', async () => {
    const s = service([[{ site_id: 's', count: '0' }], [plan(null)]]);
    await expect(s.assertComponents('p', 500)).resolves.toBeUndefined();
  });

  it('vendedor sem plano cai no gratuito', async () => {
    const s = service([[{ site_id: 's', count: '0' }], [], [plan(10)]]);
    await expect(s.assertComponents('p', 11)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
