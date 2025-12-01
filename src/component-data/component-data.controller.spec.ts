import { Test, TestingModule } from '@nestjs/testing';
import { ComponentDataController } from './component-data.controller';
import { ComponentDataService } from './component-data.service';

describe('ComponentDataController', () => {
  let controller: ComponentDataController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ComponentDataController],
      providers: [ComponentDataService],
    }).compile();

    controller = module.get<ComponentDataController>(ComponentDataController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
