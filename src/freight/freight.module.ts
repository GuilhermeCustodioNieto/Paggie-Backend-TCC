import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { FreightService } from './freight.service';
import { FreightController } from './freight.controller';

@Module({
  imports: [ProductsModule],
  controllers: [FreightController],
  providers: [FreightService],
})
export class FreightModule {}
