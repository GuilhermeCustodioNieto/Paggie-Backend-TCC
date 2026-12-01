import { AuthModule } from 'src/auth/auth.module';
import { Module } from '@nestjs/common';
import { SellerService } from './seller.service';
import { SellerController } from './seller.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Seller } from './entities/seller.entity';
import { Plan } from 'src/plans/entities/plan.entity';
import { UserModule } from 'src/user/user.module';
import { User } from 'src/user/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Seller, User, Plan]),
    UserModule,
    AuthModule,
  ],
  controllers: [SellerController],
  providers: [SellerService],
  exports: [SellerService, TypeOrmModule.forFeature([Seller, Plan])],
})
export class SellerModule {}
