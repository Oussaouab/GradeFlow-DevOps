import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createApplication } from '../src/application.js';
import { readSettings } from '../src/config/settings.js';

describe('Distribution des fichiers publics', () => {
  let app: Awaited<ReturnType<typeof createApplication>>;
  let root: string;
  const get = (path: string) => request(app.getHttpServer()).get(path);
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'gf-static-'));
    await writeFile(join(root, 'index.html'), '<title>GradeFlow</title>');
    await writeFile(join(root, 'theme.js'), 'void 0');
    app = await createApplication(readSettings({ FRONTEND_ENABLED: 'true' }), root);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    await rm(root, { recursive: true });
  });
  it('laisse le service facultatif', () => {
    expect(readSettings({}).frontend).toBe(false);
    expect(() => readSettings({ FRONTEND_ENABLED: 'yes' })).toThrow('FRONTEND_ENABLED');
  });
  it('sert le HTML sous Helmet', async () => {
    const res = await get('/').expect(200).expect('Content-Type', /html/).expect('Cache-Control', 'no-cache');
    expect(res.headers['content-security-policy']).toMatch(/script-src 'self';/);
  });
  it('sert le script de thème sans cache persistant', async () => {
    await get('/theme.js').expect(200).expect('Cache-Control', 'no-cache');
  });
  it('met en cache uniquement les actifs versionnés', async () => {
    await mkdir(join(root, 'assets'));
    await writeFile(join(root, 'assets/app-abcdef12.js'), 'void 0');
    await get('/assets/app-abcdef12.js').expect(200).expect('Cache-Control', /immutable/);
  });
  it.each(['/api/v1/absent', '/assets/missing.js', '/.env', '/unknown', '/assets/%2e%2e/index.html'])(
    'ne remplace pas une erreur par du HTML sur %s', async path => {
      await get(path).expect(404).expect('Content-Type', /json/);
    },
  );
  it('autorise la méthode HEAD sur la page principale', async () => {
    await request(app.getHttpServer()).head('/').expect(200).expect('Cache-Control', 'no-cache');
  });
  it.each(['/health/live','/health/ready','/api/v1/config','/api/v1/grading-scale','/api/v1/version','/api/docs-json'])(
    'préserve %s', async path => { await get(path).expect(200).expect('Content-Type', /json/); },
  );
  it('reste opérationnel sans fichiers publics', async () => {
    await rm(join(root, 'index.html'));
    await get('/').expect(404);
    await get('/health/ready').expect(200);
  });
});
