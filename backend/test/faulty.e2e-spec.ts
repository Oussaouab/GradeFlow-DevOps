import request from 'supertest';
import { createApplication } from '../src/application.js';
import { readSettings } from '../src/config/settings.js';

describe('Simulation contrôlée de panne HTTP 503 sur la branche isolée', () => {
  let app: Awaited<ReturnType<typeof createApplication>>;
  const version = 'v2.0.1-demo-faulty';
  const http = () => request(app.getHttpServer());
  beforeAll(async () => {
    app = await createApplication(readSettings({ APP_VERSION: version }));
    await app.init();
  });
  afterAll(async () => { await app?.close(); });

  it.each(['/health/live', '/health/ready', '/api/v1/version'])('préserve %s', async path => {
    await http().get(path).expect(200).expect('X-GradeFlow-Version', version);
  });
  it.each(['/', '/api/v1/config', '/api/v1/grading-scale'])('rend %s indisponible', async path => {
    await http().get(path).expect(503).expect('Cache-Control', 'no-store');
  });
  it('renvoie 503 pour un calcul valide', async () => {
    await http().post('/api/v1/calculator/calculate')
      .send({ items: [{ grade: '10.00', coefficient: '1.00' }, { grade: '16.00', coefficient: '2.00' }] })
      .expect(503);
  });
});
