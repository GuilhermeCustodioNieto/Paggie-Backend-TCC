import {
  IsString,
  IsNumber,
  IsOptional,
  IsArray,
  IsUUID,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProductDto {
  @ApiProperty({
    example: '310B433E-F36B-1410-8083-001CDFC41115',
    description: 'Business ID',
    format: 'uuid',
  })
  @IsString()
  @IsUUID()
  businessId: string;

  @ApiProperty({
    example: 'Bread',
    description: 'Nome do produto',
  })
  @IsString()
  name: string;

  @ApiProperty({
    example: 'A great product',
    description: 'Descrição do produto',
  })
  @IsString()
  description: string;

  @ApiProperty({ example: 19.9, description: 'Preço do produto' })
  @IsNumber()
  @Type(() => Number)
  @Min(0)
  price: number;

  @ApiPropertyOptional({ example: 10, description: 'Quantidade em estoque' })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  quantity?: number;

  @ApiPropertyOptional({
    example: ['electronics', 'phone'],
    description: 'Categorias/tipos do produto',
  })
  @IsArray()
  @IsOptional()
  productTypes?: string[];

  @ApiPropertyOptional({ example: 10.5, description: 'Altura do produto (cm)' })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  height?: number;

  @ApiPropertyOptional({ example: 0.5, description: 'Peso do produto (kg)' })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  weight?: number;

  @ApiPropertyOptional({ example: 5.0, description: 'Largura do produto (cm)' })
  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  width?: number;
}
