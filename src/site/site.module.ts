import { Module } from '@nestjs/common';
import { SiteService } from './site.service';
import { SiteController } from './site.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Site } from './entities/site.entity';
import { Business } from 'src/business/entities/business.entity';
import { Page } from 'src/pages/entities/page.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Site, Business, Page])],
  controllers: [SiteController],
  providers: [SiteService],
})
export class SiteModule {}
