import type { FindManyOptions, ObjectLiteral, Repository } from 'typeorm';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MAX_PAGE_SIZE = 100;

/** `?page=1&limit=20` — toda listagem é paginada [E1.6]. */
export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit: number = 20;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const skipOf = (q: { page: number; limit: number }) =>
  (q.page - 1) * q.limit;

export function paginated<T>(
  items: T[],
  total: number,
  q: { page: number; limit: number },
): Paginated<T> {
  return {
    items,
    total,
    page: q.page,
    limit: q.limit,
    totalPages: Math.max(1, Math.ceil(total / q.limit)),
  };
}

/** `findAndCount` paginado: a página vem do banco, nunca da memória [E1.6]. */
export async function findPage<T extends ObjectLiteral>(
  repo: Repository<T>,
  q: { page: number; limit: number },
  options: FindManyOptions<T> = {},
): Promise<Paginated<T>> {
  const [items, total] = await repo.findAndCount({
    ...options,
    skip: skipOf(q),
    take: q.limit,
  });
  return paginated(items, total, q);
}
