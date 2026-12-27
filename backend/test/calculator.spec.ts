import { readSettings } from '../src/config/settings.js';
import { CalculatorService } from '../src/modules/calculator/calculator.service.js';
import { GradingScaleService } from '../src/modules/grading-scale/grading-scale.service.js';

const calculator = new CalculatorService(new GradingScaleService(readSettings({})));
const item = (grade: string, coefficient = '1') => ({ grade, coefficient });

describe('Moyenne exacte', () => {
  it.each([
    ['un module', [item('8.1')], '8.10'],
    ['toutes à zéro', [item('0'), item('0.00', '2')], '0.00'],
    ['toutes au maximum', [item('20'), item('20', '4')], '20.00'],
    ['même note', [item('12.45', '2'), item('12.45', '7')], '12.45'],
    ['même poids', [item('8'), item('13')], '10.50'],
    ['poids différents', [item('12', '2'), item('16', '3')], '14.40'],
    ['coefficients décimaux', [item('10', '0.10'), item('16', '0.20')], '14.00'],
    ['poids minimal', [item('17.99', '0.01')], '17.99'],
    ['poids maximal', [item('15.56', '100.00')], '15.56'],
    ['14,125', [item('14.12'), item('14.13')], '14.13'],
  ] as const)('%s', (_name, inputs, result) => {
    expect(calculator.calculate(inputs).weightedAverage).toBe(result);
  });

  it('conserve les quatre décimales des produits avant la division', () => {
    expect(calculator.calculate([item('0.01', '0.01'), item('0.02', '0.02')])).toMatchObject({
      items: [{ weightedValue: '0.0001' }, { weightedValue: '0.0004' }],
      weightedSum: '0.0005', totalCoefficients: '0.03', weightedAverage: '0.02',
    });
  });

  it('cumule cent modules de poids maximal', () => {
    const result = calculator.calculate(Array.from({ length: 100 }, () => item('20', '100')));
    expect(result).toMatchObject({
      weightedSum: '200000.0000', totalCoefficients: '10000.00', weightedAverage: '20.00',
    });
  });

  it.each([
    ['9,994', '3', '2', '9.99', 'Insuffisant', false],
    ['9,995', '1', '1', '10.00', 'Passable', true],
  ] as const)('évalue mention et réussite après arrondi de %s', (_value, a, b, mean, label, reached) => {
    expect(calculator.calculate([item('9.99', a), item('10', b)])).toMatchObject({
      weightedAverage: mean, mention: label, thresholdReached: reached,
    });
  });

  it.each([
    ['0', 'Insuffisant'], ['9.99', 'Insuffisant'],
    ['10', 'Passable'], ['11.99', 'Passable'],
    ['12', 'Assez bien'], ['13.99', 'Assez bien'],
    ['14', 'Bien'], ['15.99', 'Bien'],
    ['16', 'Très bien'], ['17.99', 'Très bien'],
    ['18', 'Excellent'], ['20', 'Excellent'],
  ])('attribue à %s la mention %s', (grade, label) => {
    const result = calculator.calculate([item(grade)]);
    expect(result.mention).toBe(label);
    expect(result.weightedAverage).toMatch(/^\d+\.\d{2}$/);
  });
});
