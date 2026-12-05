import { DashboardService } from './dashboard.service';
import { forwardRef, Module } from '@nestjs/common';
import { BusinessService } from './business.service';
import { BusinessController } from './business.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Business } from './entities/business.entity';
import { Address } from 'src/user/entities/address.entity';
import { AddressModule } from 'src/user/address.module';
import { Seller } from 'src/seller/entities/seller.entity';
import { Category } from 'src/category/entities/category.entity';
import { Site } from 'src/site/entities/site.entity';
import { Page } from 'src/pages/entities/page.entity';
import { Product } from 'src/products/entities/product.entity';
import { SiteModule } from '../site/site.module';
import { FavoriteBusiness } from './favorites/favorite-business.entity';
import { FavoritesController } from './favorites/favorites.controller';
import { FavoritesService } from './favorites/favorites.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Business,
      Address,
      Seller,
      Category,
      Site,
      Page,
      Product,
      FavoriteBusiness,
    ]),
    forwardRef(() => AddressModule),
    forwardRef(() => Seller),
    forwardRef(() => Category),
    SiteModule,
  ],
  controllers: [BusinessController, FavoritesController],
  providers: [BusinessService, FavoritesService, DashboardService],
})
export class BusinessModule {}
