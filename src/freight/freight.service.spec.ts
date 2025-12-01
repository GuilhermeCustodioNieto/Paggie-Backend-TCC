import { Test, TestingModule } from '@nestjs/testing';
import { FreightService } from './freight.service';
import { ProductsService } from '../products/products.service';

describe('FreightService', () => {
  let service: FreightService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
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

    service = module.get<FreightService>(FreightService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
