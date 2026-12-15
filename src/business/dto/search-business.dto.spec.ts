import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SearchBusinessDto } from './search-business.dto';

describe('SearchBusinessDto', () => {
  const errors = (raw: Record<string, unknown>) =>
    validateSync(plainToInstance(SearchBusinessDto, raw));

  it.each(['name', '-name', 'newest', 'rating'])('aceita sort=%s', (sort) => {
    expect(errors({ sort })).toHaveLength(0);
  });

  it('recusa ordem desconhecida', () => {
    expect(errors({ sort: 'price' })).not.toHaveLength(0);
  });

  it('categorias aceitam lista separada por vírgula', () => {
    const dto = plainToInstance(SearchBusinessDto, {
      categories:
        '3f1c2a9e-0000-4000-8000-000000000000,3f1c2a9e-0000-4000-8000-000000000001',
    });
    expect(dto.categories).toHaveLength(2);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
