import { HasSafeLinks } from '../../common/safe-href';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { COMPONENT_NAMES } from '../component-names';

/** Medida CSS sem caracteres que escapem do valor (aspas, `;`, chaves, `<>`). */
const CSS_SIZE = /^[\w.%()+\-*/ ,#]{1,64}$/;

export class ComponentDataInputDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  type?: string;

  @IsOptional()
  @IsObject()
  @HasSafeLinks()
  props?: Record<string, any>;

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  productIds?: string[];

  /** Campo do multipart com a imagem deste componente (ex.: `file_3`). */
  @IsOptional()
  @IsString()
  @Matches(/^file_\d{1,4}$/, { message: 'imageField inválido' })
  imageField?: string;
}

export class CreateComponentDto {
  @IsUUID()
  @IsNotEmpty()
  @ApiProperty({
    example: '9f36fbef-4f7c-4b54-9d5c-a02a4f6031ec',
    description: 'UUID do componente',
  })
  id: string;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    example: null,
    description: 'UUID do componente pai, se houver',
  })
  parentId?: string | null;

  @IsNumber()
  @IsNotEmpty()
  @ApiProperty({
    example: 120,
    description: 'Posição X do componente',
  })
  x: number;

  @IsNumber()
  @IsNotEmpty()
  @ApiProperty({
    example: 480,
    description: 'Posição Y do componente',
  })
  y: number;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'number' ? String(value) : value,
  )
  @IsString()
  @IsNotEmpty()
  @Matches(CSS_SIZE, { message: 'medida inválida' })
  @ApiProperty({
    example: '300',
    description: 'Largura (width) do componente em pixels',
  })
  width: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'number' ? String(value) : value,
  )
  @IsString()
  @IsNotEmpty()
  @Matches(CSS_SIZE, { message: 'medida inválida' })
  @ApiProperty({
    example: '120',
    description: 'Altura (height) do componente em pixels',
  })
  height: string;

  @IsIn(COMPONENT_NAMES, { message: 'componentName não suportado' })
  @ApiProperty({
    example: 'Image',
    description: 'Nome/tipo do componente renderizável',
  })
  componentName: string;

  @IsUUID()
  @ApiProperty({
    example: '6c5031ba-2e6a-4cbd-b396-bc43d19a9b11',
    description: 'ID da página à qual o componente pertence',
  })
  pageId: string;

  @IsOptional()
  @IsObject()
  @HasSafeLinks()
  @ApiPropertyOptional({
    example: {
      color: '#ffffff',
      text: 'Comprar agora',
      borderRadius: 8,
    },
    description:
      'Objeto contendo qualquer propriedade adicional do componente (sem limite de caracteres)',
  })
  props?: Record<string, any>;

  @IsOptional()
  @ApiPropertyOptional({
    example: {
      id: '9f36fbef-4f7c-4b54-9d5c-a02a4f6031ec',
      type: 'product-grid',
      props: { columns: 4, showPrice: true },
      productIds: [
        '8b857e77-1e08-4cfe-8b99-9fe5c8b16981',
        '3fe54ef1-e2f7-4b8e-aa1e-7a7b90be6745',
      ],
    },
    description:
      'Dados avançados do componente (type, props internas e produtos relacionados)',
  })
  @ValidateNested()
  @Type(() => ComponentDataInputDto)
  data?: ComponentDataInputDto;
}
