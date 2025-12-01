import { Test, TestingModule } from '@nestjs/testing';
import { FreightController } from './freight.controller';
import { FreightService } from './freight.service';
import { ProductsService } from '../products/products.service';

describe('FreightController', () => {
  let controller: FreightController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FreightController],
      providers: [
        FreightService,
        {
          provide: ProductsService,
          useValue: {
            findOne: jest.fn(async (id: string) => ({ id, altura: 10, largura: 10, peso: 1 })),
          },
        },
      ],
    }).compile();

    controller = module.get<FreightController>(FreightController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
