import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/** O usuário vem do token; o body só traz o documento [S05]. */
export class UpgradeSellerDto {
  @ApiProperty({
    description: 'Documento do vendedor (CPF ou CNPJ)',
    example: '000.000.000-00',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  document: string;
}
