import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { AddressModule } from './address.module';
import { Address } from './entities/address.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { CartModule } from 'src/cart/cart.module';
import { AccessLevel } from 'src/access-level/entities/access-level.entity';
import { AccessLevelModule } from 'src/access-level/access-level.module';
import { Seller } from 'src/seller/entities/seller.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Address, Cart, AccessLevel, Seller]),
    forwardRef(() => AddressModule),
    forwardRef(() => CartModule),
    forwardRef(() => AccessLevelModule),
  ],
  providers: [UserService],
  exports: [UserService],
  controllers: [UserController],
})
export class UserModule {}
