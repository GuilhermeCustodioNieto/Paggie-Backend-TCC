// address.module.ts
import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AddressService } from './address.service';
import { AddressController } from './address.controller';
import { Address } from './entities/address.entity';
import { UserModule } from '../user/user.module';
import { User } from './entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Address, User]),
    forwardRef(() => UserModule),
  ],
  controllers: [AddressController],
  providers: [AddressService],
  exports: [AddressService, TypeOrmModule.forFeature([Address])],
})
export class AddressModule {}
