import {
  IsString,
  IsNumber,
  IsPositive,
  IsOptional,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePlanDto {
  @ApiProperty({ example: 'Plano Básico', description: 'Nome do plano' })
  @IsString()
  name: string;

  @ApiProperty({ example: 49.9, description: 'Preço do plano em reais' })
  @IsNumber()
  @IsPositive()
  price: number;

  @ApiProperty({ example: 1, description: 'Duração do plano em meses' })
  @IsNumber()
  @IsPositive()
  durationInMonths: number;

  @ApiPropertyOptional({
    example: 5,
    description: 'Limite de templates incluídos no plano',
  })
  @IsOptional()
  @IsNumber()
  templatesLimit?: number;

  @ApiPropertyOptional({
    example: 10,
    description: 'Limite de páginas incluídas no plano',
  })
  @IsOptional()
  @IsNumber()
  pagesLimit?: number;

  @ApiPropertyOptional({
    example: 20,
    description: 'Limite de componentes incluídos no plano',
  })
  @IsOptional()
  @IsNumber()
  componentsLimit?: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Se o plano inclui domínio',
  })
  @IsOptional()
  @IsBoolean()
  domainIncluded?: boolean;

  @ApiPropertyOptional({
    example: 'Plano ideal para iniciantes',
    description: 'Descrição do plano',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
