import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const base = 'http://' + (process.env.GRADEFLOW_TEST_HOST || '127.0.0.1') + ':' + (process.env.GRADEFLOW_PORT || 3000)
const scaleFile = process.env.GRADEFLOW_SCALE || './backend/config/grading-scale.json'
const expected = JSON.parse(readFileSync(scaleFile, 'utf8'))
const api = '/api/v1'
async function request(path, body, status = 200) {
  const response = await fetch(base + path, {
    redirect: 'error', signal: AbortSignal.timeout(5000),
    ...(body && { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body) }),
  })
  assert.equal(response.status, status, path)
  if (process.env.VERSION === 'v2.0.0') {
    assert.equal(response.headers.get('x-gradeflow-version'), process.env.VERSION, path)
  }
  return response
}
const get = async path => (await request(path)).json()
const calculate = async items => (await request(api + '/calculator/calculate', {items})).json()
const item = (grade, coefficient = '1.00') => ({grade, coefficient})

const html = await (await request('/')).text()
assert.match(html, /id="root"/)
const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:css|js))"/g)].map(match => match[1])
for (const ext of ['css', 'js']) assert(assets.some(path => path.startsWith('/assets/') && path.endsWith('.' + ext)))
for (const path of assets) {
  const response = await request(path)
  assert.match(response.headers.get('content-type'), path.endsWith('.js') ? /javascript/ : /text\/css/)
  assert((await response.text()).length > 0)
}
const health = {}
for (const [path, status] of Object.entries({live:'alive', ready:'ready'})) {
  health[path] = (await get('/health/' + path)).status
  assert.equal(health[path], status)
}
const config = await get(api + '/config')
assert.equal(config.mode, 'university')
assert.equal(config.features.calculator, true)
assert.equal(config.features.gradingScale, true)
const version = await get(api + '/version')
assert.match(version.commit, /^[0-9a-f]{7,40}$/)
if (process.env.GRADEFLOW_EXPECT_COMMIT) {
  assert.equal(version.commit, process.env.GRADEFLOW_EXPECT_COMMIT)
  assert.equal(version.version, process.env.VERSION)
} else if (version.version.startsWith('v')) {
  assert.match(version.version, /^v\d+\.\d+\.\d+$/)
} else if (version.version.startsWith('ci-')) {
  assert.match(version.version, new RegExp('^ci-' + version.commit.slice(0, 12) + '-b[1-9][0-9]*$'))
} else {
  assert.equal(version.version, 'build-' + version.commit.slice(0, 12))
}
const scale = await get(api + '/grading-scale')
assert.deepEqual(scale, expected)
const result = await calculate([item('10.00'), item('16.00','2.00')])
assert.equal(result.weightedSum, '42.0000')
assert.equal(result.totalCoefficients, '3.00')
assert.equal(result.weightedAverage, '14.00')
assert.equal(result.mention, process.argv[2] || 'Bien')
assert.equal(result.gradingScaleVersion, scale.version)
assert.equal(result.thresholdReached, Number(result.weightedAverage) >= expected.passingThreshold)
const mentions = []
for (const rule of scale.mentions) {
  const r = await calculate([item(rule.min.toFixed(2))])
  assert.equal(r.mention, rule.label)
  mentions.push(r.mention)
}
const swagger = process.env.GRADEFLOW_SWAGGER === 'true'
if (swagger) {
  assert.match(await (await request('/api/docs')).text(), /swagger-ui/i)
  const spec = await get('/api/docs-json')
  assert(spec.openapi && spec.paths[api + '/calculator/calculate'].post)
} else {
  for (const path of ['/api/docs','/api/docs-json']) await request(path, null, 404)
}
console.log(JSON.stringify({version, health, config, assets, swagger, scale, mentions, result}, null, 2))
