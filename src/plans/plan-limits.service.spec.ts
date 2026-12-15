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

const kinds = (n: number) => Array.from({ length: n }, (_, i) => `Tipo${i}`);

describe('PlanLimitsService.assertComponents (tipos por página)', () => {
  it('muitos elementos de poucos tipos passam', async () => {
    const s = service([[{ site_id: 's', types: [] }], [plan(10)]]);
    const names = Array.from({ length: 31 }, (_, i) => `Tipo${i % 5}`);
    await expect(s.assertComponents('p', names)).resolves.toBeUndefined();
  });

  it('recusa um 11º tipo com código PLAN_LIMIT', async () => {
    const s = service([[{ site_id: 's', types: kinds(10) }], [plan(10)]]);
    const error = await s
      .assertComponents('p', kinds(11))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: 'PLAN_LIMIT',
    });
  });

  it('modo add soma os tipos que a página já tem', async () => {
    const full = service([[{ site_id: 's', types: kinds(10) }], [plan(10)]]);
    await expect(
      full.assertComponents('p', ['Tipo3'], 'add'),
    ).resolves.toBeUndefined();
    const again = service([[{ site_id: 's', types: kinds(10) }], [plan(10)]]);
    await expect(
      again.assertComponents('p', ['Novo'], 'add'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('depois de um downgrade, salvar sem crescer (ou reduzindo) continua permitido', async () => {
    const s = service([[{ site_id: 's', types: kinds(15) }], [plan(10)]]);
    await expect(s.assertComponents('p', kinds(14))).resolves.toBeUndefined();
  });

  it('limite nulo = ilimitado', async () => {
    const s = service([[{ site_id: 's', types: null }], [plan(null)]]);
    await expect(s.assertComponents('p', kinds(500))).resolves.toBeUndefined();
  });

  it('vendedor sem plano cai no gratuito', async () => {
    const s = service([[{ site_id: 's', types: [] }], [], [plan(10)]]);
    await expect(s.assertComponents('p', kinds(11))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
