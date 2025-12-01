import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsObject,
  IsArray,
  IsUUID,
  IsNotEmpty,
} from 'class-validator';

export class CreateComponentDataDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: '9f36fbef-4f7c-4b54-9d5c-a02a4f6031ec',
    description: 'UUID do componente',
  })
  id: string;

  @ApiPropertyOptional({
    example: 'product-list',
    description: 'Tipo do componente especial',
  })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({
    example: { title: 'Produtos em destaque', showPrice: true },
    description: 'Propriedades adicionais do componente',
  })
  @IsOptional()
  @IsObject()
  props?: Record<string, any>;

  @ApiPropertyOptional({
    example: [
      'c8afc781-1837-4a10-a902-a8c92db2ff13',
      '1b6e637a-4d05-4d99-84b1-9ceabc3fa444',
    ],
    description: 'Lista de IDs de produtos vinculados ao componente',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  productIds?: string[];

  @IsOptional()
  imageBase64?: string;
}
