import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Gender } from '../entities/gender';

/** Aceita `a,b` ou `?x=a&x=b`. */
const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    : value;

export class SearchBusinessDto {
  @ApiPropertyOptional({
    description: 'IDs de categoria (separados por vírgula)',
  })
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

  @ApiPropertyOptional({ description: 'Trecho do nome' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
