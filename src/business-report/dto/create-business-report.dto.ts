import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class CreateBusinessReportDto {
  @ApiProperty({
    description: 'ID do usuário que criou a denúncia',
    example: 'aabbccdd-1122-3344-5566-778899aabbcc',
  })
  @IsUUID()
  @IsNotEmpty()
  authorId: string;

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
