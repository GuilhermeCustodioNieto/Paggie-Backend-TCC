import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class CreateAddressDto {
  @ApiProperty({
    example: 'Rua Exemplo',
    description: 'Logradouro do endereço',
  })
  @IsNotEmpty()
  @MaxLength(255)
  street: string;

  @ApiProperty({
    example: '123',
    description: 'Número da residência',
    required: false,
  })
  @IsOptional()
  @MaxLength(10)
  number?: string;

  @ApiProperty({
    example: 'Apto 12',
    description: 'Complemento',
    required: false,
  })
  @IsOptional()
  @MaxLength(255)
  complement?: string;

  @ApiProperty({ example: 'Centro', description: 'Bairro', required: false })
  @IsOptional()
  @MaxLength(255)
  district?: string;

  @ApiProperty({ example: 'São Paulo', description: 'Cidade do endereço' })
  @IsNotEmpty()
  @MaxLength(100)
  city: string;

  @ApiProperty({ example: 'SP', description: 'Estado do endereço' })
  @IsNotEmpty()
  @MaxLength(50)
  state: string;

  @ApiProperty({ example: '01234-567', description: 'CEP do endereço' })
  @IsNotEmpty()
  @MaxLength(20)
  zipCode: string;

  @ApiProperty({
    example: 'uuid-do-usuario',
    description: 'ID do usuário',
    required: false,
  })
  @IsOptional()
  userId?: string;
}
