import { Test, TestingModule } from '@nestjs/testing';
import { BusinessReportController } from './business-report.controller';
import { BusinessReportService } from './business-report.service';

describe('BusinessReportController', () => {
  let controller: BusinessReportController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BusinessReportController],
      providers: [BusinessReportService],
    }).compile();

    controller = module.get<BusinessReportController>(BusinessReportController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
