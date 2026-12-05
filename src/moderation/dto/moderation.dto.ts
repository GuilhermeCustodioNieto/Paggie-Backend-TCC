import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination';
import { Status } from '../../user/entities/status';
import { ReportStatus } from '../report-status';

export const REPORT_KINDS = ['business', 'product'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

export class ReportQueueQueryDto extends PaginationQueryDto {
  @ApiProperty({ enum: REPORT_KINDS })
  @IsIn(REPORT_KINDS)
  kind: ReportKind;

  @ApiPropertyOptional({ enum: ReportStatus, default: ReportStatus.OPEN })
  @IsOptional()
  @IsEnum(ReportStatus)
  status: ReportStatus = ReportStatus.OPEN;
}

export class ResolveReportDto {
  @ApiProperty({ enum: [ReportStatus.RESOLVED, ReportStatus.DISMISSED] })
  @IsIn([ReportStatus.RESOLVED, ReportStatus.DISMISSED])
  decision: ReportStatus.RESOLVED | ReportStatus.DISMISSED;

  @ApiPropertyOptional({ description: 'Resposta a quem denunciou' })
  @IsOptional()
  @IsString()
  @Length(2, 1000)
  response?: string;

  @ApiPropertyOptional({
    description: 'Bloqueia a loja denunciada (ou a dona do produto)',
  })
  @IsOptional()
  @IsBoolean()
  blockBusiness?: boolean;
}

export class SetStatusDto {
  @ApiProperty({ enum: Status })
  @IsEnum(Status)
  status: Status;
}
