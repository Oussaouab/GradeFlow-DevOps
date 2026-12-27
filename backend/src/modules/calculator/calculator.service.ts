import { Injectable } from '@nestjs/common';
import { GradingScaleService } from '../grading-scale/grading-scale.service.js';

export interface GradeItem {
  moduleName?: string;
  grade: string;
  coefficient: string;
}

// Les chaînes ont déjà passé la validation du contrat décimal.
function hundredths(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

function format(value: bigint, digits: number): string {
  const text = value.toString().padStart(digits + 1, '0');
  return text.slice(0, -digits) + '.' + text.slice(-digits);
}

@Injectable()
export class CalculatorService {
  constructor(private readonly grading: GradingScaleService) {}

  calculate(input: readonly GradeItem[]) {
    let total = 0n;
    let sum = 0n;
    const items = input.map(({ moduleName, grade, coefficient }) => {
      const mark = hundredths(grade);
      const weight = hundredths(coefficient);
      const product = mark * weight;
      total += weight;
      sum += product;
      return {
        ...(moduleName === undefined ? {} : { moduleName }),
        grade: format(mark, 2),
        coefficient: format(weight, 2),
        weightedValue: format(product, 4),
      };
    });

    // Le quotient est en centièmes. Le reste décide seul du demi supérieur.
    const rounded = sum / total + (2n * (sum % total) >= total ? 1n : 0n);
    const weightedAverage = format(rounded, 2);
    return {
      items,
      totalCoefficients: format(total, 2),
      weightedSum: format(sum, 4),
      weightedAverage,
      ...this.grading.evaluate(weightedAverage),
    };
  }
}
