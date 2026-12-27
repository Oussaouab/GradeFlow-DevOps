import { fileURLToPath } from 'node:url';
import { readSettings, ConfigurationError } from '../src/config/settings.js';
import { loadScale, validateScale } from '../src/modules/grading-scale/scale.js';
import { GradingScaleService } from '../src/modules/grading-scale/grading-scale.service.js';
import { HealthController } from '../src/modules/health/health.controller.js';

const fixture = (name: string) => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
const base = { version: 'exemple', passingThreshold: 11.5, mentions: [{ min: 0, label: 'Unique' }] };
const rule = (min: unknown) => ({ min, label: 'Test' });

describe('Barème', () => {
  it('charge le fichier initial et fige les règles en mémoire', () => {
    const scale = loadScale(readSettings({}).scalePath);
    expect(scale).toMatchObject({ version: '1.0', passingThreshold: 10 });
    expect(Object.isFrozen(scale.mentions)).toBe(true);
    expect(Object.isFrozen(scale.mentions[0])).toBe(true);
  });

  it('permet une seule mention et un seuil indépendant', () => {
    expect(validateScale(base)).toEqual(base);
  });

  it('utilise les bornes décimales, sans les confondre avec la réussite', () => {
    const service = new GradingScaleService(readSettings({ GRADING_SCALE_PATH: fixture('alternative.json') }));
    expect(service.evaluate('14.24').mention).toBe('À consolider');
    expect(service.evaluate('14.25')).toMatchObject({ mention: 'Solide', thresholdReached: false });
    expect(service.evaluate('15.00').thresholdReached).toBe(true);
  });

  it.each([
    ['absent.json', 'inaccessible'], ['invalid-json.txt', 'JSON valide'],
  ])('refuse le fichier %s', (path, diagnostic) => {
    expect(() => loadScale(fixture(path))).toThrow(diagnostic);
  });

  it.each([
    ['structure', null], ['sans version', { ...base, version: undefined }],
    ['version vide', { ...base, version: '  ' }],
    ['sans liste', { ...base, mentions: undefined }], ['liste vide', { ...base, mentions: [] }],
    ['premier seuil', { ...base, mentions: [rule(1)] }],
    ['doublon', { ...base, mentions: [rule(0), rule(0)] }],
    ['décroissant', { ...base, mentions: [rule(0), rule(14), rule(12)] }],
    ['négatif', { ...base, mentions: [rule(-1)] }],
    ['hors plage', { ...base, mentions: [rule(0), rule(21)] }],
    ['non numérique', { ...base, mentions: [rule('0')] }],
    ['infini', { ...base, mentions: [rule(0), rule(Infinity)] }],
    ['NaN', { ...base, mentions: [rule(NaN)] }],
    ['mention vide', { ...base, mentions: [{ min: 0, label: '  ' }] }],
    ['réussite absente', { ...base, passingThreshold: undefined }],
    ['réussite négative', { ...base, passingThreshold: -1 }],
    ['réussite hors plage', { ...base, passingThreshold: 21 }],
    ['réussite non numérique', { ...base, passingThreshold: '10' }],
    ['réussite non finie', { ...base, passingThreshold: Infinity }],
  ] as const)('refuse un barème invalide (%s)', (_case, value) => {
    expect(() => validateScale(value)).toThrow(ConfigurationError);
  });
});

describe('Configuration', () => {
  it.each([
    ['PORT', '0'], ['PORT', '65536'], ['PORT', '3.5'], ['PORT', '12x'], ['PORT', ''],
    ['HOST', 'bad host'], ['APP_MODE', 'standalone'], ['APP_MODE', 'other'],
    ['SWAGGER_ENABLED', 'yes'], ['NODE_ENV', 'no'], ['APP_VERSION', ''],
    ['APP_COMMIT', 'not-a-hash'], ['GRADING_SCALE_PATH', ' '],
  ])('refuse %s=%s', (key, value) => {
    expect(() => readSettings({ [key]: value })).toThrow(key);
  });

  it('désactive Swagger par défaut en production', () => {
    expect(readSettings({ NODE_ENV: 'production' }).swagger).toBe(false);
  });

  it('signale 503 si le barème est indisponible', () => {
    const probe = new HealthController({} as GradingScaleService);
    expect(() => probe.ready()).toThrow(expect.objectContaining({ status: 503 }));
  });
});
