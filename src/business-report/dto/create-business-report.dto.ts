import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateBusinessReportDto {
  @ApiProperty({
    description: 'Preenchido pelo servidor com o usuário do token',
    example: 'aabbccdd-1122-3344-5566-778899aabbcc',
  })
  @IsOptional()
  @IsUUID()
  authorId?: string;

  @ApiProperty({
    description: 'ID do negócio denunciado',
    example: 'cdef1234-5678-90ab-cdef-1234567890ab',
  })
  @IsUUID()
  @IsNotEmpty()
  businessId: string;

  @ApiProperty({
    description: 'Descrição da denúncia feita contra o negócio',
    example: 'O estabelecimento está vendendo produtos vencidos.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;
}
