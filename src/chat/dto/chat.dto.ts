import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

export class StartConversationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  businessId: string;
}

export class SendMessageDto {
  @ApiProperty({ example: 'Olá! Vocês entregam no sábado?' })
  @IsString()
  @Length(1, 2000)
  body: string;
}

export class MessagesQueryDto {
  @ApiPropertyOptional({
    description: 'Mensagens anteriores a esta data (cursor)',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  before?: Date;

  @ApiPropertyOptional({ default: 30, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 30;
}
