import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePaggieReviewDto {
  @ApiProperty({
    example: 'O sistema é excelente, super intuitivo e rápido!',
    description: 'Texto da avaliação feita pelo usuário.',
  })
  @IsString()
  @IsNotEmpty()
  text: string;

  @ApiProperty({
    example: 'João Silva',
    description: 'Nome do autor da avaliação.',
  })
  @IsString()
  @IsNotEmpty()
  reviewerName: string;

  @ApiProperty({
    example: 'Empresário',
    description: 'Cargo ou profissão do autor da avaliação.',
  })
  @IsString()
  @IsNotEmpty()
  reviewerJob: string;
}
