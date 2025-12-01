import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { Product } from './entities/product.entity';
import { Business } from 'src/business/entities/business.entity';
import { ProductImage } from './entities/product-images.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Product, Business, ProductImage])],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
