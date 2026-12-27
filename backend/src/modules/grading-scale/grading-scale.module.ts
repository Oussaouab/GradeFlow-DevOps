import { Module } from '@nestjs/common';
import { GradingScaleController } from './grading-scale.controller.js';
import { GradingScaleService } from './grading-scale.service.js';

@Module({
  controllers: [GradingScaleController],
  providers: [GradingScaleService],
  exports: [GradingScaleService],
})
export class GradingScaleModule {}
