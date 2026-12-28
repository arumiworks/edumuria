import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../worker/index.ts'

const readyEnv = {
  VITE_FIREBASE_PROJECT_ID: 'demo-school',
  VITE_FIREBASE_DATABASE_ID: 'default',
  FIREBASE_SERVICE_ACCOUNT: '{"project_id":"demo-school"}',
  EDUMURIA_BUCKET: {},
  RELEASE_SHA: 'abc123',
}

function request(path, init = {}) {
  return new Request('https://app.test' + path, init)
}

test('health reports missing Worker bindings without calling Firestore', async () => {
  const missing = await app.fetch(request('/api/health'), {})
  assert.equal(missing.status, 503)
  assert.deepEqual(await missing.json(), { ok: false, api: 'hono', revision: 'unversioned' })

  const ready = await app.fetch(request('/api/health'), readyEnv)
  assert.equal(ready.status, 200)
  assert.deepEqual(await ready.json(), { ok: true, api: 'hono', revision: 'abc123' })
})

test('unknown API routes return 404 and health rejects non-GET', async () => {
  const missing = await app.fetch(request('/api/unknown'), readyEnv)
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).error, 'Rute tidak ditemukan.')

  const method = await app.fetch(request('/api/health', { method: 'POST' }), readyEnv)
  assert.equal(method.status, 405)
})

test('data, push and Gemini reject missing identity before service account use', async () => {
  for (const path of ['/api/data', '/api/push', '/api/ai/gemini']) {
    const res = await app.fetch(request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }), readyEnv)
    assert.equal(res.status, 401, path)
    assert.equal((await res.json()).error, 'Silakan masuk kembali.')
  }
})

test('cross-origin API calls are rejected', async () => {
  const res = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.test',
      'Content-Type': 'application/json',
    },
    body: '{}',
  }), readyEnv)
  assert.equal(res.status, 403)
  assert.equal((await res.json()).error, 'Asal permintaan tidak diizinkan.')
})

test('storage GET without identity is rejected and write methods stay closed', async () => {
  const unauth = await app.fetch(request('/api/storage/school_data/demo.json'), readyEnv)
  assert.equal(unauth.status, 401)

  const put = await app.fetch(request('/api/storage/school_data/demo.json', { method: 'PUT' }), readyEnv)
  assert.equal(put.status, 405)
})
