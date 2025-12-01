import { Module } from '@nestjs/common';
import { ComponentsService } from './components.service';
import { ComponentsController } from './components.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Component } from './entities/component.entity';
import { PagesService } from 'src/pages/pages.service';
import { PagesModule } from 'src/pages/pages.module';
import { ComponentData } from 'src/component-data/entities/component-data.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Component, ComponentData]), PagesModule],
  controllers: [ComponentsController],
  providers: [ComponentsService],
})
export class ComponentsModule {}
