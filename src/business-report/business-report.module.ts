import { Module } from '@nestjs/common';
import { BusinessReportService } from './business-report.service';
import { BusinessReportController } from './business-report.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessReport } from './entities/business-report.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BusinessReport])],
  controllers: [BusinessReportController],
  providers: [BusinessReportService],
})
export class BusinessReportModule {}
