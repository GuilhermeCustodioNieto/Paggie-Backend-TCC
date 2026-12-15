import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination';
import { Status } from '../../user/entities/status';

export const ADMIN_BUSINESS_SORTS = ['oldest', 'name', '-name'] as const;

export class AdminBusinessQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: Status,
    description: 'Ex.: UNDER_ANALYSIS (fila de aprovação)',
  })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;

  @ApiPropertyOptional({ description: 'Busca por nome do negócio' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    enum: ADMIN_BUSINESS_SORTS,
    default: 'oldest',
    description: 'oldest (fila de aprovação), name, -name',
  })
  @IsOptional()
  @IsIn(ADMIN_BUSINESS_SORTS)
  sort: (typeof ADMIN_BUSINESS_SORTS)[number] = 'oldest';
}

export class CreatedPerDayQueryDto {
  @ApiPropertyOptional({ default: 90, minimum: 1, maximum: 366 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  days: number = 90;
}
