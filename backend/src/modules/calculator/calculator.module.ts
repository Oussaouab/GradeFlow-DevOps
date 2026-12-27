import { Module } from '@nestjs/common';
import { GradingScaleModule } from '../grading-scale/grading-scale.module.js';
import { CalculatorController } from './calculator.controller.js';
import { CalculatorService } from './calculator.service.js';

@Module({
  imports: [GradingScaleModule],
  controllers: [CalculatorController],
  providers: [CalculatorService],
})
export class CalculatorModule {}
