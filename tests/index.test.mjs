import test from 'node:test'
import assert from 'node:assert/strict'
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose'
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

const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
const docsRoot = 'projects/demo-school/databases/demo-db/documents'

function encodeFields(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => {
    if (Array.isArray(value)) return [key, { arrayValue: { values: value.map(item => ({ stringValue: item })) } }]
    if (typeof value === 'boolean') return [key, { booleanValue: value }]
    return [key, { stringValue: String(value) }]
  }))
}

function firestoreDoc(collection, id, data) {
  return {
    name: `${docsRoot}/${collection}/${id}`,
    updateTime: '2026-01-01T00:00:00.000000Z',
    fields: encodeFields(data),
  }
}

async function signedEnv() {
  return {
    ...readyEnv,
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'service@example.test',
      private_key: await exportPKCS8(privateKey),
      project_id: 'demo-school',
    }),
  }
}

async function bearer() {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({
    iss: 'https://securetoken.google.com/demo-school', aud: 'demo-school',
    sub: 'pengawas', iat: now, auth_time: now, exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'demo' }).sign(privateKey)
}

function mockCloud(t, { institutionsFail = false, pagedDirectory = false } = {}) {
  const jwkReady = exportJWK(publicKey)
  const students = [
    firestoreDoc('students', 'siswa-a', { npsn: 'A', nama: 'Siswa A', kelas: 'Kelas 4A' }),
    firestoreDoc('students', 'siswa-b', { npsn: 'B', nama: 'Siswa B', kelas: 'Kelas 4A' }),
    firestoreDoc('students', 'siswa-c', { npsn: 'C', nama: 'Siswa C', kelas: 'Kelas 4A' }),
    firestoreDoc('students', 'siswa-d', { npsn: 'D', nama: 'Siswa D', kelas: 'Kelas 4A' }),
  ]
  const institutions = [
    firestoreDoc('institutions', 'A', { npsn: 'A', kecamatan: 'Bae' }),
    firestoreDoc('institutions', 'B', { npsn: 'B', kecamatan: 'bae' }),
    firestoreDoc('institutions', 'C', { npsn: 'C', kecamatan: 'Jati' }),
  ]
  const firstPage = pagedDirectory
    ? Array.from({ length: 1500 }, (_, index) => firestoreDoc('institutions', 'page-' + String(index).padStart(4, '0'), {
      npsn: 'page-' + String(index).padStart(4, '0'),
      kecamatan: 'Lain',
    }))
    : institutions
  const secondPage = pagedDirectory
    ? [firestoreDoc('institutions', 'D', { npsn: 'D', kecamatan: 'Bae' })]
    : []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const href = String(url)
    if (href.includes('securetoken')) {
      const jwk = await jwkReady
      return Response.json({ keys: [{ ...jwk, kid: 'demo', alg: 'RS256', use: 'sig' }] })
    }
    if (href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'sample-token', expires_in: 3600 })
    }
    if (href.endsWith('/users/pengawas')) {
      return Response.json(firestoreDoc('users', 'pengawas', {
        approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', kecamatan: 'Bae',
        binaanNpsn: ['C'], excludedBinaanNpsn: [],
      }))
    }
    if (href.endsWith('/system_config/bootstrap')) return new Response(null, { status: 404 })
    if (href.endsWith(':runQuery')) {
      const query = JSON.parse(init.body).structuredQuery
      const collection = query.from[0].collectionId
      if (collection === 'institutions') {
        if (institutionsFail) return Response.json({ error: { message: 'down' } }, { status: 503 })
        if (query.orderBy?.[0]?.field?.fieldPath !== '__name__') {
          throw new Error('institution directory must order by document name')
        }
        const startAfter = query.startAt?.values?.[0]?.referenceValue
        const page = startAfter ? secondPage : firstPage
        return Response.json(page.map(document => ({ document })))
      }
      const filter = query.where?.fieldFilter
      const npsn = filter?.value?.stringValue
      const npsnIn = filter?.op === 'IN'
        ? (filter.value?.arrayValue?.values ?? []).map(item => item.stringValue)
        : null
      return Response.json(students.filter(document => {
        const school = document.fields.npsn.stringValue
        if (npsnIn) return npsnIn.includes(school)
        return school === npsn
      }).map(document => ({ document })))
    }
    throw new Error('unexpected ' + href)
  })
}

test('approved supervisor expands kecamatan schools from the institution directory', async t => {
  mockCloud(t)
  const token = await bearer()
  const env = await signedEnv()
  const listed = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', collection: 'students' }),
  }), env)
  assert.equal(listed.status, 200)
  const body = await listed.json()
  assert.deepEqual(body.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-b', 'siswa-c'])
  assert.equal(JSON.stringify(body).includes('kecamatan'), false)
})

test('supervisor directory paging includes a school after the first 1500 institutions', async t => {
  mockCloud(t, { pagedDirectory: true })
  const token = await bearer()
  const env = await signedEnv()
  const listed = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', collection: 'students' }),
  }), env)
  assert.equal(listed.status, 200)
  assert.deepEqual((await listed.json()).rows.map(row => row.id).sort(), ['siswa-a', 'siswa-c', 'siswa-d'])
})

test('supervisor keeps npsn and binaan scope when the institution list fails', async t => {
  mockCloud(t, { institutionsFail: true })
  const token = await bearer()
  const env = await signedEnv()
  const listed = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'list', collection: 'students' }),
  }), env)
  assert.equal(listed.status, 200)
  assert.deepEqual((await listed.json()).rows.map(row => row.id).sort(), ['siswa-a', 'siswa-c'])
})

test('API responses disable shared caches and reject non-JSON writes', async t => {
  const health = await app.fetch(request('/api/health'), readyEnv)
  assert.equal(health.headers.get('Cache-Control'), 'private, no-store')
  assert.equal(health.headers.get('X-Content-Type-Options'), 'nosniff')

  const plain = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: { Authorization: 'Bearer unused', 'Content-Type': 'text/plain' },
    body: '{}',
  }), readyEnv)
  assert.equal(plain.status, 401)

  const jwkReady = exportJWK(publicKey)
  t.mock.method(globalThis, 'fetch', async (url) => {
    const href = String(url)
    if (href.includes('securetoken')) {
      const jwk = await jwkReady
      return Response.json({ keys: [{ ...jwk, kid: 'demo', alg: 'RS256', use: 'sig' }] })
    }
    throw new Error('unexpected ' + href)
  })
  const token = await bearer()
  const env = await signedEnv()
  const badType = await app.fetch(request('/api/data', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'text/plain' },
    body: '{}',
  }), env)
  assert.equal(badType.status, 415)
  assert.equal((await badType.json()).error, 'Format harus JSON.')
})

test('pending accounts cannot call Gemini or private storage', async t => {
  const jwkReady = exportJWK(publicKey)
  t.mock.method(globalThis, 'fetch', async (url) => {
    const href = String(url)
    if (href.includes('securetoken')) {
      const jwk = await jwkReady
      return Response.json({ keys: [{ ...jwk, kid: 'demo', alg: 'RS256', use: 'sig' }] })
    }
    if (href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'sample-token', expires_in: 3600 })
    }
    if (href.endsWith('/users/pengawas')) {
      return Response.json(firestoreDoc('users', 'pengawas', {
        approvalStatus: 'pending', role: 'Guru Kelas', npsn: 'A',
      }))
    }
    if (href.endsWith('/system_config/bootstrap')) return new Response(null, { status: 404 })
    throw new Error('unexpected ' + href)
  })
  const token = await bearer()
  const env = await signedEnv()
  const gemini = await app.fetch(request('/api/ai/gemini', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: '{}',
  }), env)
  assert.equal(gemini.status, 403)
  assert.equal((await gemini.json()).error, 'Akun belum disetujui.')
  const file = await app.fetch(request('/api/storage/school_data/demo.json', {
    headers: { Authorization: 'Bearer ' + token },
  }), env)
  assert.equal(file.status, 403)
})

test('push limiter returns 429 before Firestore reads', async t => {
  const jwkReady = exportJWK(publicKey)
  t.mock.method(globalThis, 'fetch', async (url) => {
    const href = String(url)
    if (href.includes('securetoken')) {
      const jwk = await jwkReady
      return Response.json({ keys: [{ ...jwk, kid: 'demo', alg: 'RS256', use: 'sig' }] })
    }
    throw new Error('unexpected ' + href)
  })
  const token = await bearer()
  const env = {
    ...await signedEnv(),
    NOTICE_LIMIT: { limit: async () => ({ success: false }) },
  }
  const limited = await app.fetch(request('/api/push', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: '{}',
  }), env)
  assert.equal(limited.status, 429)
  assert.equal((await limited.json()).error, 'Terlalu banyak permintaan.')
})
