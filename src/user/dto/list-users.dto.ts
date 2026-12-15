import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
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

  @ApiPropertyOptional({ enum: ['COMMON', 'SELLER', 'ADMIN'] })
  @IsOptional()
  @IsIn(['COMMON', 'SELLER', 'ADMIN'])
  accessLevel?: 'COMMON' | 'SELLER' | 'ADMIN';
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
