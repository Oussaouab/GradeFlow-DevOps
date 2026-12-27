import assert from 'node:assert/strict'

const base = 'http://' + process.env.MINIKUBE_IP + ':30050'
const items = [{grade:'10.00', coefficient:'1.00'}, {grade:'16.00', coefficient:'2.00'}]
const report = {}
for (const [path, status] of Object.entries({
  '/health/live': 200, '/health/ready': 200, '/api/v1/version': 200,
  '/': 503, '/api/v1/config': 503, '/api/v1/calculator/calculate': 503,
})) {
  const options = path.endsWith('calculate') ?
    {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({items})} : {}
  const res = await fetch(base + path, {...options, signal:AbortSignal.timeout(5000), redirect:'error'})
  assert.equal(res.status, status, path)
  assert.equal(res.headers.get('x-gradeflow-version'), 'v2.0.1-demo-faulty')
  const data = await res.json()
  if (path.endsWith('version')) {
    assert.equal(data.commit, process.env.GIT_COMMIT)
    assert.equal(data.version, 'v2.0.1-demo-faulty')
  }
  if (path.startsWith('/health/')) assert.equal(data.status, path.endsWith('live') ? 'alive' : 'ready')
  report[path] = {status, data}
}
console.log(JSON.stringify(report, null, 2))
