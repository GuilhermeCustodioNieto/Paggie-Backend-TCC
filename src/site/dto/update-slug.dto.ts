import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class UpdateSlugDto {
  @ApiProperty({
    example: 'cafe-da-maria',
    description: 'Endereço do site: letras minúsculas, números e hífens',
  })
  @IsString()
  @MaxLength(63)
  slug: string;
}
