import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createApplication } from '../src/application.js';
import { REQUEST_LIMIT } from '../src/app.module.js';
import { readSettings } from '../src/config/settings.js';

const calculate = '/api/v1/calculator/calculate';
const reference = { items: [
  { moduleName: 'DevOps II', grade: '12.00', coefficient: '2.00' },
  { moduleName: 'DevSecOps', grade: '16.00', coefficient: '3.00' },
] };
const item = { grade: '12', coefficient: '1' };
const paths = [
  calculate, '/api/v1/config', '/api/v1/grading-scale', '/api/v1/version',
  '/health/live', '/health/ready',
];

async function start(env: NodeJS.ProcessEnv) {
  const server = await createApplication(readSettings(env));
  await server.init();
  return server;
}

describe('API publique sans base de données ni secrets', () => {
  let app: NestExpressApplication;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => { app = await start({ NODE_ENV: 'test' }); });
  afterAll(async () => { await app?.close(); });

  it('rend le détail exact et le même barème que la consultation publique', async () => {
    const scale = await http().get('/api/v1/grading-scale').expect(200);
    expect(scale.body.version).toBe('1.0');
    expect(scale.body.passingThreshold).toBe(10);
    const result = await http().post(calculate).send(reference).expect(200);
    expect(result.body).toEqual({
      items: [
        { ...reference.items[0], weightedValue: '24.0000' },
        { ...reference.items[1], weightedValue: '48.0000' },
      ],
      totalCoefficients: '5.00', weightedSum: '72.0000', weightedAverage: '14.40',
      mention: 'Bien', passingThreshold: '10.00', thresholdReached: true,
      gradingScaleVersion: scale.body.version,
    });
    expect(scale.body.mentions).toContainEqual({ min: 14, label: result.body.mention });
  });

  it('accepte zéro, les poids limites et les noms facultatifs', async () => {
    const result = await http().post(calculate).send({ items: [
      { grade: '0', coefficient: '0.01' },
      { grade: '20.00', coefficient: '100', moduleName: 'é'.repeat(100) },
    ] }).expect(200);
    expect(result.body.items[0]).toEqual({ grade: '0.00', coefficient: '0.01', weightedValue: '0.0000' });
  });

  it('accepte cent modules', async () => {
    await http().post(calculate).send({ items: Array(100).fill(item) }).expect(200);
  });

  it('refuse une requête sans corps', async () => {
    await http().post(calculate).expect(400);
  });

  it.each([
    ['objet vide', {}], ['tableau racine', [item]], ['aucun module', { items: [] }],
    ['101 modules', { items: Array(101).fill(item) }], ['objet au lieu du tableau', { items: item }],
    ['élément null', { items: [null] }], ['élément tableau', { items: [[item]] }],
    ['élément chaîne', { items: ['12'] }], ['élément incomplet', { items: [{}] }],
    ['propriété inconnue', { items: [item], surprise: true }],
    ['moyenne imposée', { items: [item], weightedAverage: '20.00' }],
    ['mention imposée', { items: [item], mention: 'Excellent' }],
    ['réussite imposée', { items: [item], thresholdReached: true }],
  ] as const)('rejette la structure (%s)', async (_name, data) => {
    await http().post(calculate).send(data as object).expect(400);
  });

  it.each([
    ['grade', '-1'], ['grade', '20.01'], ['grade', '21'], ['grade', '1.234'],
    ['grade', ''], ['grade', '  '], ['grade', '12x'], ['grade', '12,5'],
    ['grade', 'NaN'], ['grade', 'Infinity'], ['grade', '1e1'], ['grade', 12],
    ['grade', false], ['grade', null], ['grade', ['12']], ['grade', {}],
    ['coefficient', '0'], ['coefficient', '0.00'], ['coefficient', '-1'],
    ['coefficient', '100.01'], ['coefficient', '101'], ['coefficient', '0.001'],
    ['coefficient', ''], ['coefficient', 'a'], ['coefficient', 'NaN'],
    ['coefficient', 'Infinity'], ['coefficient', 1], ['coefficient', null],
    ['moduleName', 'a'.repeat(101)], ['moduleName', null], ['moduleName', 42],
    ['fraud', '20'],
  ] as const)('refuse %s = %j avec une erreur localisée', async (field, value) => {
    const result = await http().post(calculate).send({ items: [{ ...item, [field]: value }] }).expect(400);
    expect(result.body).toMatchObject({
      statusCode: 400, error: 'VALIDATION_ERROR', details: [{ field: 'items.0.' + field }],
    });
  });

  it('ne révèle pas le corps JSON mal formé', async () => {
    const result = await http().post(calculate).type('json').send('{"exemple":').expect(400);
    expect(result.body).toEqual({ error: 'BAD_REQUEST', statusCode: 400, message: 'Le corps JSON est invalide.' });
  });

  it('rejette les clés réservées avant la transformation des DTO', async () => {
    await http().post(calculate).type('json')
      .send('{"items":[{"grade":"12","coefficient":"1","__proto__":{}}]}').expect(400);
  });

  it('limite la taille du corps', async () => {
    const result = await http().post(calculate).send({ data: 'x'.repeat(131072) }).expect(413);
    expect(result.body.error).toBe('PAYLOAD_TOO_LARGE');
  });

  it('expose seulement les options publiques et protège les en-têtes', async () => {
    const response = await http().get('/api/v1/config').set('Origin', 'https://example.org').expect(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.body).toEqual({
      name: 'GradeFlow', mode: 'university',
      features: { calculator: true, gradingScale: true },
    });
  });

  it.each([
    ['/health/live', { status: 'alive' }],
    ['/health/ready', { status: 'ready' }],
    ['/api/v1/config', { name: 'GradeFlow', mode: 'university', features: { calculator: true, gradingScale: true } }],
    ['/api/v1/version', { name: 'GradeFlow', version: 'development' }],
  ] as const)('limite les informations de %s', async (url, body) => {
    await http().get(url).expect(200, body);
  });

  it.each(['/api/v1/config', '/api/v1/version', '/api/v1/grading-scale'])(
    'ne publie aucune écriture sur %s', async url => {
      const response = await http().post(url).send({}).expect(404);
      expect(response.body.error).toBe('NOT_FOUND');
    });

  it('sert Swagger et valide le document OpenAPI et les six opérations', async () => {
    await http().get('/api/docs').expect(200).expect(/Swagger UI/);
    const { body } = await http().get('/api/docs-json').expect(200);
    expect(Object.keys(body.paths).sort()).toEqual([...paths].sort());
    for (const path of paths) {
      const verb = path === calculate ? 'post' : 'get';
      expect(Object.keys(body.paths[path])).toEqual([verb]);
      expect(body.paths[path][verb].responses['200'].content['application/json'].schema).toBeDefined();
    }
    expect(body.components.schemas.CalculateDto.properties.items.maxItems).toBe(100);
    await SwaggerParser.validate(body);
  });
});

it('change de barème, de seuil et de version injectée', async () => {
  const app = await start({
    GRADING_SCALE_PATH: fileURLToPath(new URL('./fixtures/alternative.json', import.meta.url)),
    APP_VERSION: 'test', APP_COMMIT: 'a70f831', SWAGGER_ENABLED: 'false',
  });
  try {
    const http = request(app.getHttpServer());
    await http.get('/api/docs').expect(404);
    await http.get('/api/docs-json').expect(404);
    await http.get('/api/v1/version').expect('X-GradeFlow-Version', 'test')
      .expect(200, { name: 'GradeFlow', version: 'test', commit: 'a70f831' });
    const scale = await http.get('/api/v1/grading-scale').expect(200);
    expect(scale.body).toMatchObject({ version: 'test-2', passingThreshold: 15 });
    const result = await http.post(calculate).send(reference).expect(200);
    expect(result.body).toMatchObject({
      weightedAverage: '14.40', gradingScaleVersion: 'test-2', passingThreshold: '15.00',
      mention: 'Solide', thresholdReached: false,
    });
  } finally {
    await app.close();
  }
});

it('bloque le démarrage si le barème explicite est corrompu', async () => {
  const invalid = fileURLToPath(new URL('./fixtures/invalid-json.txt', import.meta.url));
  await expect(start({ GRADING_SCALE_PATH: invalid })).rejects.toThrow('JSON valide');
});

it('limite les requêtes publiques sans bloquer la santé', async () => {
  const app = await start({ NODE_ENV: 'production' });
  try {
    const http = request(app.getHttpServer());
    for (let i = 0; i < REQUEST_LIMIT; i++) await http.get('/api/v1/config').expect(200);
    const response = await http.get('/api/v1/config').expect(429);
    expect(response.body.error).toBe('RATE_LIMITED');
    const health = await http.get('/health/ready').expect(200);
    expect(health.headers['x-ratelimit-limit']).toBeUndefined();
  } finally {
    await app.close();
  }
}, 15000);
