import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ListUsersQueryDto, SignupsQueryDto } from './list-users.dto';

describe('ListUsersQueryDto', () => {
  const parse = (raw: Record<string, unknown>) => {
    const dto = plainToInstance(ListUsersQueryDto, raw);
    return { dto, errors: validateSync(dto) };
  };

  it('converte seller=true/false da query string em boolean', () => {
    expect(parse({ seller: 'true' }).dto.seller).toBe(true);
    expect(parse({ seller: 'false' }).dto.seller).toBe(false);
    expect(parse({}).dto.seller).toBeUndefined();
  });

  it('recusa seller, status e nível de acesso inválidos', () => {
    expect(parse({ seller: 'talvez' }).errors).not.toHaveLength(0);
    expect(parse({ status: 'QUALQUER' }).errors).not.toHaveLength(0);
    expect(parse({ accessLevel: 'ROOT' }).errors).not.toHaveLength(0);
  });

  it('aceita filtros válidos e herda a paginação', () => {
    const { dto, errors } = parse({
      q: 'maria',
      status: 'BLOCKED',
      accessLevel: 'ADMIN',
      page: '2',
    });
    expect(errors).toHaveLength(0);
    expect(dto).toMatchObject({
      q: 'maria',
      accessLevel: ['ADMIN'],
      page: 2,
      limit: 20,
    });
    expect(parse({ accessLevel: 'COMMON,SELLER' }).dto.accessLevel).toEqual([
      'COMMON',
      'SELLER',
    ]);
  });
});

describe('SignupsQueryDto', () => {
  it('padrão de 90 dias, máximo de 366', () => {
    expect(plainToInstance(SignupsQueryDto, {}).days).toBe(90);
    expect(
      validateSync(plainToInstance(SignupsQueryDto, { days: '400' })),
    ).not.toHaveLength(0);
  });
});
