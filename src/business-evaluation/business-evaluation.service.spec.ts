import { Test, TestingModule } from '@nestjs/testing';
import { BusinessEvaluationService } from './business-evaluation.service';

describe('BusinessEvaluationService', () => {
  let service: BusinessEvaluationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BusinessEvaluationService],
    }).compile();

    service = module.get<BusinessEvaluationService>(BusinessEvaluationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
