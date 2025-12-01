import { Module } from "@nestjs/common";
import { ComponentDataService } from "./component-data.service";
import { ComponentDataController } from "./component-data.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Component } from "src/components/entities/component.entity";
import { ComponentData } from "./entities/component-data.entity";
import { Product } from "src/products/entities/product.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Component, ComponentData, Product])],
  controllers: [ComponentDataController],
  providers: [ComponentDataService],
})
export class ComponentDataModule {}
