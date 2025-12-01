import { Module } from "@nestjs/common";
import { PagesService } from "./pages.service";
import { PagesController } from "./pages.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Page } from "./entities/page.entity";
import { Component } from "src/components/entities/component.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Page, Component])],
  controllers: [PagesController],
  providers: [PagesService],
  exports: [PagesService],
})
export class PagesModule {}
