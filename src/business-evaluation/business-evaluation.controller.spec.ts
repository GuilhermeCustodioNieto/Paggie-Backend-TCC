import { Test, TestingModule } from '@nestjs/testing';
import { BusinessEvaluationController } from './business-evaluation.controller';
import { BusinessEvaluationService } from './business-evaluation.service';

describe('BusinessEvaluationController', () => {
  let controller: BusinessEvaluationController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BusinessEvaluationController],
      providers: [BusinessEvaluationService],
    }).compile();

    controller = module.get<BusinessEvaluationController>(BusinessEvaluationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
