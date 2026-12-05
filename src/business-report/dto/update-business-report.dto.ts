import { PartialType } from '@nestjs/swagger';
import { CreateBusinessReportDto } from './create-business-report.dto';

export class UpdateBusinessReportDto extends PartialType(
  CreateBusinessReportDto,
) {}
