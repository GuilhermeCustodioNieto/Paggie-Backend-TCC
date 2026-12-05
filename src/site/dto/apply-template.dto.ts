import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class ApplyTemplateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  templateId: string;
}
