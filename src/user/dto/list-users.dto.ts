import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from 'src/common/pagination';
import { Status } from '../entities/status';

/** Aceita `a,b` ou `?x=a&x=b`. */
const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    : value;

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' || value === true
    ? true
    : value === 'false' || value === false
      ? false
      : value;

/** Filtros do painel de usuários, aplicados no banco [E1.6]. */
export class ListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Busca por nome ou e-mail' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: Status })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;

  @ApiPropertyOptional({
    description: 'true: só vendedores; false: só não vendedores',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  seller?: boolean;

  @ApiPropertyOptional({
    enum: ['COMMON', 'SELLER', 'ADMIN'],
    isArray: true,
    description: 'Um ou mais níveis (`COMMON,SELLER`)',
  })
  @IsOptional()
  @Transform(toList)
  @IsArray()
  @IsIn(['COMMON', 'SELLER', 'ADMIN'], { each: true })
  accessLevel?: ('COMMON' | 'SELLER' | 'ADMIN')[];
}

export class SignupsQueryDto {
  @ApiPropertyOptional({ default: 90, minimum: 1, maximum: 366 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  days: number = 90;
}
