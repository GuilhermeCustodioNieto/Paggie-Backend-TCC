import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class UploadComponentImageDto {
  @ApiProperty({
    description: 'ID do componente ao qual a imagem pertence',
    example: 'uuid-do-componente',
  })
  @IsUUID()
  componentId: string;
}
