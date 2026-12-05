import { PartialType } from '@nestjs/swagger';
import { CreateComponentDataDto } from './create-component-data.dto';
import { IsArray, IsOptional, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateComponentDataDto extends PartialType(
  CreateComponentDataDto,
) {
  @ApiPropertyOptional({
    example: ['7d92356a-4b6a-4a6a-9f2e-63a2b18d72f1'],
    description: 'Lista de IDs de produtos a associar ou atualizar',
  })
  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  productIds?: string[];
}
