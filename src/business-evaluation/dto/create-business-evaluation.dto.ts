import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsString, IsUUID } from 'class-validator';

export class CreateBusinessEvaluationDto {
  @ApiProperty({
    description: 'ID do usuário que avaliou o negócio',
    example: '1a2b3c4d-5678-90ab-cdef-1234567890ab',
  })
  @IsUUID()
  @IsNotEmpty()
  valuerId: string;

  @ApiProperty({
    description: 'ID do negócio avaliado',
    example: 'aabbccdd-1122-3344-5566-778899aabbcc',
  })
  @IsUUID()
  @IsNotEmpty()
  businessId: string;

  @ApiProperty({
    description: 'Descrição da avaliação feita pelo usuário',
    example: 'Atendimento rápido e funcionários simpáticos.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Nota atribuída ao negócio (ex: 1 a 5)',
    example: 5,
  })
  @IsNumber()
  @IsNotEmpty()
  note: number;
}
