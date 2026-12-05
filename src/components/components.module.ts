import { Module } from '@nestjs/common';
import { ComponentsService } from './components.service';
import { ComponentsController } from './components.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Component } from './entities/component.entity';
import { PagesModule } from 'src/pages/pages.module';
import { PlansModule } from '../plans/plans.module';
import { ComponentData } from 'src/component-data/entities/component-data.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Component, ComponentData]),
    PagesModule,
    PlansModule,
  ],
  controllers: [ComponentsController],
  providers: [ComponentsService],
})
export class ComponentsModule {}
