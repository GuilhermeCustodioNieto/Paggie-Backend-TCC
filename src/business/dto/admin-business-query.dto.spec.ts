import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  AdminBusinessQueryDto,
  CreatedPerDayQueryDto,
} from './admin-business-query.dto';

describe('AdminBusinessQueryDto', () => {
  const parse = (raw: Record<string, unknown>) => {
    const dto = plainToInstance(AdminBusinessQueryDto, raw);
    return { dto, errors: validateSync(dto) };
  };

  it('padrão: fila de aprovação (mais antigos primeiro), página 1', () => {
    expect(parse({}).dto).toMatchObject({ sort: 'oldest', page: 1 });
  });

  it('aceita nome em ordem crescente/decrescente e recusa outras ordens', () => {
    expect(parse({ sort: '-name', q: 'loja' }).errors).toHaveLength(0);
    expect(parse({ sort: 'createdAt' }).errors).not.toHaveLength(0);
    expect(parse({ q: 'x'.repeat(101) }).errors).not.toHaveLength(0);
  });
});

describe('CreatedPerDayQueryDto', () => {
  it('janela padrão de 90 dias, entre 1 e 366', () => {
    expect(plainToInstance(CreatedPerDayQueryDto, {}).days).toBe(90);
    expect(
      validateSync(plainToInstance(CreatedPerDayQueryDto, { days: '0' })),
    ).not.toHaveLength(0);
  });
});
