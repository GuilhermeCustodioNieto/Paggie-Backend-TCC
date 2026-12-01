import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { Admin } from './entities/admin.entity';
import { UserModule } from '../user/user.module';
import { EmailModule } from '../email/email.module';
import { ProductsModule } from '../products/products.module';
import { SellerModule } from '../seller/seller.module';
import { OrdersModule } from '../orders/orders.module';
import { User } from 'src/user/entities/user.entity';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { Seller } from 'src/seller/entities/seller.entity';
import { Site } from 'src/site/entities/site.entity';
import { Business } from 'src/business/entities/business.entity';
import { AuthModule } from 'src/auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Admin,
      User,
      AccessLevel,
      Seller,
      Site,
      Business,
    ]),
    forwardRef(() => UserModule),
    EmailModule,
    AuthModule,
    ProductsModule,
    SellerModule,
    OrdersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
