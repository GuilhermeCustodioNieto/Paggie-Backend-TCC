import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from '../products/entities/product.entity';
import { FreightService } from './freight.service';
import { FreightController } from './freight.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Product])],
  controllers: [FreightController],
  providers: [FreightService],
  exports: [FreightService],
})
export class FreightModule {}
