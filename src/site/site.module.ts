import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SiteService } from './site.service';
import { SiteController } from './site.controller';
import { Site } from './entities/site.entity';
import { Business } from '../business/entities/business.entity';
import { Page } from '../pages/entities/page.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Site, Business, Page])],
  controllers: [SiteController],
  providers: [SiteService],
  exports: [SiteService],
})
export class SiteModule {}
