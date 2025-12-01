import { IsString, IsUUID, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StatusPage } from '../entities/StatusPage';
import { TypePage } from '../entities/TypePage';

export class CreatePageDto {
  @ApiProperty({
    example: 'Página Inicial',
    description: 'Título da página que será criada',
  })
  @IsString()
  title: string;

  @ApiProperty({
    example: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
    description: 'ID do site ao qual a página pertence',
  })
  @IsUUID()
  siteId: string;

  @ApiPropertyOptional({
    description: 'Status atual da página',
    enum: StatusPage,
    enumName: 'StatusPage',
    example: StatusPage.SKETCH,
    default: StatusPage.SKETCH,
  })
  @IsOptional()
  @IsEnum(StatusPage, {
    message:
      'O status deve ser um dos seguintes valores: SKETCH, NOT_VISIBLE ou VISIBLE',
  })
  status?: StatusPage;

  @ApiPropertyOptional({
    description: 'Define o tipo da página (cliente final ou modelo)',
    enum: TypePage,
    enumName: 'TypePage',
    example: TypePage.CUSTOMER_VIEW,
    default: TypePage.CUSTOMER_VIEW,
  })
  @IsOptional()
  @IsEnum(TypePage, {
    message:
      'O tipo deve ser um dos seguintes valores: CUSTOMER_VIEW ou TEMPLATE_VIEW',
  })
  type?: TypePage;
}
