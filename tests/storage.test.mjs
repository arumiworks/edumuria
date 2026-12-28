import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync, gunzipSync } from 'node:zlib'
import { storage } from '../worker/storage.ts'

const teacher = { uid: 't', role: 'Guru Kelas', npsn: 'A', schools: ['A'], admin: false }
const principal = { ...teacher, uid: 'p', role: 'Kepala Sekolah' }
const supervisor = { uid: 's', role: 'Pengawas', npsn: 'B', schools: ['A', 'C'], admin: false }
const admin = { uid: 'a', role: 'Super Admin', npsn: '', schools: [], admin: true }
const moduleKey = 'modul_konten/old-id/2026-2027/owner/doc.bin'
const packed = value => gzipSync(JSON.stringify(value))

function fixture(files = {}) {
  const calls = []
  const bucket = {
    async get(key) {
      calls.push(key)
      if (!Object.hasOwn(files, key)) return null
      const bytes = Buffer.from(files[key])
      const response = new Response(bytes)
      return {
        body: response.body,
        size: bytes.length,
        arrayBuffer: () => response.arrayBuffer(),
        httpMetadata: { contentType: 'text/html' },
      }
    },
  }
  const read = (key, user = teacher, method = 'GET') =>
    storage(new Request('https://example.test/api/storage/' + key, { method }), bucket, user)
  return { calls, read }
}

test('public logos check actual raster content and ignore untrusted metadata', async () => {
  const { read } = fixture({
    'school_logos/A.png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    'school_logos/B.png': '<svg></svg>',
  })
  const response = await read('school_logos/A.png', null)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'image/png')
  assert.match(response.headers.get('cache-control'), /public/)
  assert.equal((await read('school_logos/B.png', null)).status, 415)
  assert.equal((await read('school_logos/C.png', null)).status, 404)
  assert.equal((await read('school_data/A.json.gz', null)).status, 401)
})

test('unsupported keys and all client writes are rejected before R2', async () => {
  const { read, calls } = fixture()
  for (const key of ['school_logos/x.svg', 'school_data/A%2Fz.json.gz', 'school_data/A%00.json.gz',
    'school_data/%ZZ', 'school_data/%252f.json.gz', 'modul_index/A..json', 'other/A.png']) {
    assert.equal((await read(key, admin)).status, 400)
  }
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
    for (const key of ['school_logos/A.png', 'modul_index/A.json', 'school_data/A.json.gz', moduleKey]) {
      assert.equal((await read(key, admin, method)).status, 405)
    }
  }
  assert.deepEqual(calls, [])
})

test('deny cross-school, unknown roles, out-of-scope supervision and private bundles before R2', async () => {
  const { read, calls } = fixture()
  for (const [path, user] of [
    ['school_data/B.json.gz', teacher],
    ['school_data/B.json.gz', supervisor],
    ['school_data/A.json.gz', { ...teacher, role: 'unknown' }],
    ['school_data/A.json.gz', { ...teacher, npsn: '' }],
    ['school_data/A_archive.json.gz', teacher],
    ['school_data/A_archive.json.gz', supervisor],
    ['school_data/B_archive.json.gz', principal],
    ['school_data/_global.json.gz', principal],
    ['school_data/_global.json.gz', { ...teacher, role: 'Super Admin' }],
    ['modul_index/B.json', teacher],
    [moduleKey + '?npsn=B', teacher],
  ]) {
    assert.equal((await read(path, user)).status, 403, path)
  }
  assert.deepEqual(calls, [])
})

test('core bundles validate embedded school, report missing data and do not cache private responses', async () => {
  const { read } = fixture({
    'school_data/A.json.gz': packed({ npsn: 'A', students: [] }),
    'school_data/C.json.gz': packed({ npsn: 'B' }),
    'school_data/D.json.gz': 'invalid',
  })
  for (const user of [teacher, principal, supervisor, admin]) {
    const response = await read('school_data/A.json.gz?unpack=1', user)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal((await response.json()).npsn, 'A')
  }
  assert.equal((await read('school_data/C.json.gz', supervisor)).status, 403)
  assert.equal((await read('school_data/D.json.gz', admin)).status, 502)
  assert.equal((await read('school_data/B.json.gz', admin)).status, 404)
})

test('archive redaction applies to JSON and gzip. Only admins read the global file', async () => {
  const entry = { npsn: 'A', adminMessages: [1], transferRequests: [2], aktivasiGuru: [3], members: [4] }
  const { read } = fixture({
    'school_data/A_archive.json.gz': packed(entry),
    'school_data/_global.json.gz': packed({ totals: { schools: 1 } }),
  })
  const archive = 'school_data/A_archive.json.gz'
  const filtered = { ...entry, adminMessages: [], transferRequests: [], aktivasiGuru: [] }
  assert.deepEqual(await (await read(archive + '?unpack=1', principal)).json(), filtered)
  const raw = await read(archive, principal)
  assert.equal(raw.headers.get('content-type'), 'application/gzip')
  assert.deepEqual(JSON.parse(gunzipSync(await raw.arrayBuffer()).toString()), filtered)
  assert.deepEqual(await (await read(archive + '?unpack=1', admin)).json(), { ...entry, aktivasiGuru: [] })
  const global = await read('school_data/_global.json.gz?unpack=1', admin)
  assert.equal((await global.json()).totals.schools, 1)
})

test('module requests require the exact key in an authorized school index', async () => {
  const index = { npsn: 'A', items: [{ storagePath: moduleKey }] }
  const { read, calls } = fixture({
    'modul_index/A.json': JSON.stringify(index),
    'modul_index/B.json': JSON.stringify(index),
    [moduleKey]: packed({ kind: 'rpm' }),
  })
  assert.deepEqual(await (await read('modul_index/A.json')).json(), index)
  for (const [user, query] of [[teacher, ''], [supervisor, '&npsn=A'], [admin, '&npsn=A']]) {
    const result = await read(moduleKey + '?unpack=1' + query, user)
    assert.equal(result.status, 200)
    assert.equal((await result.json()).kind, 'rpm')
  }
  calls.length = 0
  assert.equal((await read(moduleKey.replace('doc.bin', 'other.bin'))).status, 403)
  assert.equal((await read(moduleKey + '?npsn=C', supervisor)).status, 403)
  assert.equal((await read(moduleKey + '?npsn=B', admin)).status, 502)
  assert.deepEqual(calls, ['modul_index/A.json', 'modul_index/C.json', 'modul_index/B.json'])
})
