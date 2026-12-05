import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { paginated, PaginationQueryDto, skipOf } from './pagination';

describe('paginação', () => {
  const parse = (raw: Record<string, unknown>) => {
    const dto = plainToInstance(PaginationQueryDto, raw);
    return { dto, errors: validateSync(dto) };
  };

  it('padrão: página 1, 20 itens', () => {
    expect(parse({}).dto).toMatchObject({ page: 1, limit: 20 });
  });

  it('converte a query string em número', () => {
    expect(parse({ page: '3', limit: '10' }).dto).toMatchObject({
      page: 3,
      limit: 10,
    });
  });

  it.each([{ page: '0' }, { limit: '101' }, { limit: 'abc' }])(
    'recusa %o',
    (raw) => {
      expect(parse(raw).errors.length).toBeGreaterThan(0);
    },
  );

  it('calcula offset e total de páginas', () => {
    expect(skipOf({ page: 3, limit: 10 })).toBe(20);
    expect(paginated([1, 2], 21, { page: 1, limit: 10 })).toEqual({
      items: [1, 2],
      total: 21,
      page: 1,
      limit: 10,
      totalPages: 3,
    });
    expect(paginated([], 0, { page: 1, limit: 10 }).totalPages).toBe(1);
  });
});
