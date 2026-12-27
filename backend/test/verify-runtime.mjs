// Exécuter depuis backend/ après npm run build. Aucune compilation dans ce test.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';

const host = '127.0.0.1';
const body = JSON.stringify({ items: [
  { moduleName: 'DevOps II', grade: '12.00', coefficient: '2.00' },
  { moduleName: 'DevSecOps', grade: '16.00', coefficient: '3.00' },
] });

function snapshot() {
  const hash = createHash('sha256');
  const times = {};
  for (const name of readdirSync('dist', { recursive: true }).sort()) {
    const path = 'dist/' + name;
    const stat = statSync(path, { bigint: true });
    if (!stat.isFile()) continue;
    hash.update(name).update('\0').update(readFileSync(path));
    times[name] = stat.mtimeNs;
  }
  return { sha256: hash.digest('hex'), times };
}

async function getPort() {
  const server = createServer();
  server.listen(0, host);
  await once(server, 'listening');
  const port = server.address().port;
  server.close();
  await once(server, 'close');
  return port;
}

const initial = snapshot();
const reference = readFileSync('config/grading-scale.json');
console.log('dist SHA-256', initial.sha256);

async function run(settings, expected) {
  const port = await getPort();
  const child = spawn(process.execPath, ['dist/main.js'], {
    env: { HOST: host, PORT: String(port), NODE_ENV: 'test', ...settings },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exit = once(child, 'exit');
  let diagnostic = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { diagnostic += chunk; });
  const deadline = setTimeout(() => child.kill('SIGTERM'), 12000);

  async function get(path, options) {
    const result = await fetch('http://' + host + ':' + port + path, {
      ...options, signal: AbortSignal.timeout(3000),
    });
    assert.equal(result.status, 200, path);
    return result;
  }

  try {
    if (expected instanceof RegExp) {
      const [code] = await exit;
      assert.equal(code, 1);
      assert.match(diagnostic, expected);
      console.log('Refus contrôlé', diagnostic.trim());
      return;
    }
    const output = await Promise.race([once(child.stdout, 'data'), exit]);
    assert.match(String(output[0]), /GradeFlow écoute/, diagnostic);
    const results = {};
    for (const path of ['/health/live', '/health/ready',
      '/api/v1/version', '/api/v1/config', '/api/v1/grading-scale', '/api/docs-json']) {
      results[path] = await (await get(path)).json();
    }
    assert.equal(results['/health/live'].status, 'alive');
    assert.equal(results['/health/ready'].status, 'ready');
    assert.equal(results['/api/v1/config'].mode, 'university');
    assert.equal(results['/api/v1/version'].version, 'development');
    assert.equal(Object.keys(results['/api/docs-json'].paths).length, 6);
    assert.match(await (await get('/api/docs')).text(), /Swagger UI/);
    await get('/api/docs/swagger-ui-bundle.js').then(res => res.arrayBuffer());
    const result = await (await get('/api/v1/calculator/calculate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    })).json();
    console.log(port, JSON.stringify(result));
    assert.equal(result.weightedAverage, '14.40');
    assert.equal(result.gradingScaleVersion, results['/api/v1/grading-scale'].version);
    assert.deepEqual([result.gradingScaleVersion, result.mention, result.thresholdReached], expected);
  } finally {
    clearTimeout(deadline);
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    await exit;
    assert.deepEqual(snapshot(), initial);
    assert.deepEqual(readFileSync('config/grading-scale.json'), reference);
  }
}

const baseline = ['1.0', 'Bien', true];
await run({}, baseline);
await run({ GRADING_SCALE_PATH: 'test/fixtures/alternative.json' }, ['test-2', 'Solide', false]);
await run({}, baseline);
await run({ GRADING_SCALE_PATH: 'test/fixtures/invalid-json.txt' }, /JSON valide/);
await run({ APP_MODE: 'standalone' }, /APP_MODE/);
await run({ PORT: '65536' }, /PORT/);
console.log('Barème original, empreinte et dates de modification de dist inchangés.');
