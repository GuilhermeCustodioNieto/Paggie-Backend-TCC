import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SiteService } from './site.service';
import { RevalidationService } from './revalidation.service';
import { TemplatesService } from './templates.service';
import { PlansModule } from '../plans/plans.module';
import { SiteController } from './site.controller';
import { Site } from './entities/site.entity';
import { Business } from '../business/entities/business.entity';
import { Page } from '../pages/entities/page.entity';
import { Component } from '../components/entities/component.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Site, Business, Page, Component]),
    PlansModule,
  ],
  controllers: [SiteController],
  providers: [SiteService, RevalidationService, TemplatesService],
  exports: [SiteService, RevalidationService],
})
export class SiteModule {}
