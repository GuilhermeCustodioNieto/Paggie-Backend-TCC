import { Order } from '../orders/entities/order.entity';
import { Module } from '@nestjs/common';
import { BusinessEvaluationService } from './business-evaluation.service';
import { BusinessEvaluationController } from './business-evaluation.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessEvaluation } from './entities/business-evaluation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([BusinessEvaluation, Order])],
  controllers: [BusinessEvaluationController],
  providers: [BusinessEvaluationService],
})
export class BusinessEvaluationModule {}
