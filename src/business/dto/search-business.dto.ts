import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Gender } from '../entities/gender';
import { PaginationQueryDto } from '../../common/pagination';

/** Aceita `a,b` ou `?x=a&x=b`. */
const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    : value;

export const STOREFRONT_SORTS = ['name', '-name', 'newest', 'rating'] as const;

/** Filtros da vitrine (E2.4). */
export class SearchBusinessDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'IDs de categoria (vírgula)' })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsUUID('all', { each: true })
  categories?: string[];

  @ApiPropertyOptional({ enum: Gender, isArray: true })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsEnum(Gender, { each: true })
  gender?: Gender[];

  @ApiPropertyOptional({ description: 'Trecho do nome ou da descrição' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    description: 'Cidade (exata, sem diferenciar maiúsculas)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ description: 'UF' })
  @IsOptional()
  @IsString()
  @MaxLength(2)
  state?: string;

  @ApiPropertyOptional({ enum: STOREFRONT_SORTS, default: 'name' })
  @IsOptional()
  @IsIn(STOREFRONT_SORTS)
  sort?: (typeof STOREFRONT_SORTS)[number];
}
