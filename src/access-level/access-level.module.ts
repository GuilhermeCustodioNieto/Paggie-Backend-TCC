import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessLevelService } from './access-level.service';
import { AccessLevelController } from './access-level.controller';
import { AccessLevel } from './entities/access-level.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AccessLevel])],
  controllers: [AccessLevelController],
  providers: [AccessLevelService],
  exports: [AccessLevelService],
})
export class AccessLevelModule {}
