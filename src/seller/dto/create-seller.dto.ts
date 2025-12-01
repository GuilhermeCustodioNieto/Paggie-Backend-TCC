import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateSellerDto {
  @ApiProperty({
    description: 'Documento do vendedor (CPF, somente números)',
    example: '12345678900',
    minLength: 11,
    maxLength: 11,
  })
  @IsString()
  @IsNotEmpty()
  @Length(11, 14, { message: 'O tamanho do documento está inválido.' })
  document: string;

  @ApiProperty({
    description: 'ID do usuário que está se tornando um vendedor',
  })
  @IsString()
  @IsNotEmpty()
  userId: string;
}
