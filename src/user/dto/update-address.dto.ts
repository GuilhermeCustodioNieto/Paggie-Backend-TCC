import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, MaxLength } from 'class-validator';

export class UpdateAddressDto {
  @ApiPropertyOptional({
    example: 'Rua das Flores',
    description: 'Nome da rua',
  })
  @IsOptional()
  @MaxLength(255)
  street?: string;

  @ApiPropertyOptional({ example: '123', description: 'Número da residência' })
  @IsOptional()
  @MaxLength(10)
  number?: string;

  @ApiPropertyOptional({ example: 'Apto 12', description: 'Complemento' })
  @IsOptional()
  @MaxLength(255)
  complement?: string;

  @ApiPropertyOptional({ example: 'Centro', description: 'Bairro' })
  @IsOptional()
  @MaxLength(255)
  district?: string;

  @ApiPropertyOptional({ example: 'São Paulo', description: 'Cidade' })
  @IsOptional()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'SP', description: 'Estado' })
  @IsOptional()
  @MaxLength(50)
  state?: string;

  @ApiPropertyOptional({ example: '01234-567', description: 'CEP' })
  @IsOptional()
  @MaxLength(20)
  zipCode?: string;

  @ApiPropertyOptional({ description: 'ID do endereço', example: 1 })
  @IsOptional()
  id?: string;
}
