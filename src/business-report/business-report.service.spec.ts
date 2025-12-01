import { Test, TestingModule } from '@nestjs/testing';
import { BusinessReportService } from './business-report.service';

describe('BusinessReportService', () => {
  let service: BusinessReportService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BusinessReportService],
    }).compile();

    service = module.get<BusinessReportService>(BusinessReportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
