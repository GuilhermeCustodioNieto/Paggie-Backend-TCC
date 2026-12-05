import { DataSource, EntityManager } from 'typeorm';
import { AccessLevel } from '../access-level/entities/access-level.entity';
import { Category } from '../category/entities/category.entity';
import { Plan } from '../plans/entities/plan.entity';
import { ACCESS_LEVELS, CATEGORIES, PLANS } from './seed-data';
import { runSeeds } from './seeds';

/** Banco em memória mínimo: guarda o que foi inserido por entidade. */
function fakeDataSource(initial: Map<unknown, Record<string, unknown>[]>) {
  const rows = initial;
  const table = (entity: unknown) => {
    if (!rows.has(entity)) rows.set(entity, []);
    return rows.get(entity)!;
  };
  const manager = {
    existsBy: (entity: unknown, where: Record<string, unknown>) =>
      Promise.resolve(
        table(entity).some((row) =>
          Object.entries(where).every(([k, v]) => row[k] === v),
        ),
      ),
    count: (entity: unknown) => Promise.resolve(table(entity).length),
    insert: (entity: unknown, values: unknown) => {
      table(entity).push(...([values].flat() as Record<string, unknown>[]));
      return Promise.resolve();
    },
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<unknown>) =>
      work(manager),
  } as unknown as DataSource;
  return { dataSource, rows };
}

describe('runSeeds', () => {
  it('em banco vazio, cria níveis de acesso, planos e categorias', async () => {
    const { dataSource, rows } = fakeDataSource(new Map());

    const result = await runSeeds(dataSource);

    expect(result).toEqual({
      accessLevels: ACCESS_LEVELS.length,
      plans: PLANS.length,
      categories: CATEGORIES.length,
    });
    expect(rows.get(AccessLevel)!.map((r) => r.name)).toEqual([
      ...ACCESS_LEVELS,
    ]);
    expect(rows.get(Plan)).toHaveLength(PLANS.length);
    expect(rows.get(Category)).toHaveLength(CATEGORIES.length);
  });

  it('é idempotente: a segunda execução não insere nada', async () => {
    const { dataSource } = fakeDataSource(new Map());
    await runSeeds(dataSource);

    expect(await runSeeds(dataSource)).toEqual({
      accessLevels: 0,
      plans: 0,
      categories: 0,
    });
  });

  it('não recria categorias se o admin já tem as suas', async () => {
    const { dataSource, rows } = fakeDataSource(
      new Map([[Category, [{ name: 'Minha categoria' }]]]),
    );

    await runSeeds(dataSource);

    expect(rows.get(Category)).toEqual([{ name: 'Minha categoria' }]);
  });

  it('completa só o plano que falta, sem tocar no existente', async () => {
    const edited = { ...PLANS[0], price: 9.9 };
    const { dataSource, rows } = fakeDataSource(new Map([[Plan, [edited]]]));

    const result = await runSeeds(dataSource);

    expect(result.plans).toBe(PLANS.length - 1);
    expect(rows.get(Plan)![0]).toBe(edited);
  });
});
