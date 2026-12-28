import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { push } from '../worker/push.ts'

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const env = {
  VITE_FIREBASE_PROJECT_ID: 'demo-school',
  VITE_FIREBASE_DATABASE_ID: '(default)',
  FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
    project_id: 'demo-school',
    client_email: 'service@example.invalid',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  }),
}
const admin = { uid: 'admin', admin: true, approved: true, role: 'Super Admin', status: 'approved' }
const pending = { uid: 'pending', admin: false, approved: false, role: 'Guru Kelas', status: 'pending' }
const broadcast = { mode: 'broadcast', targetScope: 'all', title: 'Info', body: 'Pengumuman' }
const decision = { mode: 'approval_decision', targetUid: 'guru', title: 'Status', body: 'Aktif' }
const register = { mode: 'new_registration' }
const root = 'projects/demo-school/databases/default/documents' // pragma: allowlist secret
const send = (data, user = admin, config = env) => push(new Request('https://demo.invalid/api/push', {
  method: 'POST', body: JSON.stringify(data),
}), config, user)
const fields = values => Object.fromEntries(Object.entries(values).map(([k, stringValue]) => [k, { stringValue }]))
const device = (uid, token = uid) => ({
  name: `${root}/fcm_tokens/${token}`, updateTime: '2026-01-01T00:00:00Z',
  fields: fields({ uid, token, role: 'Super Admin', npsn: '99999999' }),
})

function mockServices(t, pages, onDelivery = () => Response.json({})) {
  const sent = []
  const removed = []
  const mock = t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input)
    if (url.host === 'oauth2.googleapis.com') {
      assert.ok(init.body.get('assertion'))
      return Response.json({ access_token: 'stub' })
    }
    assert.equal(init.headers.Authorization, 'Bearer stub')
    if (url.host === 'fcm.googleapis.com') {
      const { message } = JSON.parse(init.body)
      sent.push(message)
      return onDelivery(message)
    }
    assert.equal(url.host, 'firestore.googleapis.com')
    if (init.method === 'DELETE') {
      removed.push(url)
      return Response.json({})
    }
    if (url.pathname.endsWith(':batchGet')) {
      return Response.json(JSON.parse(init.body).documents.map(name => {
        const uid = name.split('/').at(-1)
        if (uid === 'absent') return { missing: name }
        return { found: { name, fields: fields({
          role: uid === 'admin' ? 'Super Admin' : 'Guru Kelas',
          npsn: uid === 'guru' ? '12345678' : '87654321',
          approvalStatus: uid === 'pending' ? 'pending' : 'approved',
        }) } }
      }))
    }
    assert.equal(url.pathname, `/v1/${root}/fcm_tokens`)
    const page = Number(url.searchParams.get('pageToken') ?? '0')
    return Response.json({
      documents: pages[page],
      nextPageToken: pages[page + 1] ? String(page + 1) : undefined,
    })
  })
  return { sent, removed, mock }
}

test('rejects incomplete, ambiguous or untrusted input before OAuth', async t => {
  const { mock } = mockServices(t, [])
  for (const data of [
    null, {}, { mode: 'unknown' }, { ...broadcast, targetScope: undefined },
    { ...broadcast, targetScope: 'role' }, { ...broadcast, targetScope: 'school', targetValue: ' ' },
    { ...broadcast, targetValue: 'Guru Kelas' }, { ...broadcast, targetUid: 'guru' },
    { ...decision, targetUid: '' }, { ...decision, targetScope: 'all' },
    { ...broadcast, link: 'https://example.org' }, { ...broadcast, link: '//example.org' },
    { ...decision, body: '' },
  ]) assert.equal((await send(data)).status, 400)
  assert.equal((await send({ ...register, link: '//example.org' }, pending)).status, 400)
  assert.equal((await send({ ...register, targetUid: 'guru' }, pending)).status, 400)
  assert.equal((await send(register)).status, 403)
  assert.equal((await send(register, { ...pending, status: 'rejected' })).status, 403)
  assert.equal((await send({ ...broadcast, admin: true }, pending)).status, 403)
  assert.equal((await send(decision, { ...admin, admin: false })).status, 403)
  assert.equal((await send(broadcast, { ...admin, uid: '' })).status, 401)
  assert.equal((await send(broadcast, admin, {})).status, 503)
  assert.equal(mock.mock.callCount(), 0)
})

test('pending registration uses a fixed template and current admin profiles only', async t => {
  const { sent } = mockServices(t, [['guru', 'admin', 'pending', 'absent'].map(uid => device(uid))])
  const result = await send({ ...register, title: 'custom', body: 'custom', link: '/' }, pending)
  assert.equal(result.status, 200)
  assert.deepEqual(sent.map(m => m.token), ['admin'])
  assert.ok(!JSON.stringify(sent).includes('custom'))
  assert.equal(sent[0].webpush.fcm_options.link, 'https://demo.invalid/?modul=superadmin')
})

test('decision, school and role selection use active profiles instead of token metadata', async t => {
  const { sent } = mockServices(t, [['guru', 'admin', 'pending', 'absent'].map(uid => device(uid))])
  for (const data of [
    decision,
    { ...broadcast, targetScope: 'school', targetValue: '12345678' },
    { ...broadcast, targetScope: 'role', targetValue: 'Guru Kelas' },
  ]) {
    assert.equal((await send(data)).status, 200)
    assert.deepEqual(sent.splice(0).map(m => m.token), ['guru'])
  }
})

test('paginates beyond 300 devices and deduplicates repeated tokens', async t => {
  const pages = Array.from({ length: 3 }, (_, page) =>
    Array.from({ length: 100 }, (_, index) => device('guru', `p${page}_${index}`)))
  pages.push([device('guru', 'p0_0'), device('guru', 'last')])
  const { sent } = mockServices(t, pages)
  assert.deepEqual(await (await send(broadcast)).json(),
    { ok: true, sentCount: 301, failedCount: 0, totalMatched: 301 })
  assert.equal(new Set(sent.map(m => m.token)).size, 301)
})

test('aborts oversized lists before delivering any messages', async t => {
  const { sent } = mockServices(t, Array.from({ length: 11 }, () => [device('guru')]))
  assert.equal((await send(broadcast)).status, 422)
  assert.equal(sent.length, 0)
})

test('isolates failures and deletes only explicitly unregistered tokens with a precondition', async t => {
  const { removed } = mockServices(t, [['ok', 'stale', 'lost', 'timeout'].map(id => device('guru', id))], m => {
    if (m.token === 'timeout') throw new Error('network')
    if (m.token === 'stale') return Response.json({
      error: { details: [{ errorCode: 'UNREGISTERED' }] },
    }, { status: 404 })
    if (m.token === 'lost') return Response.json({}, { status: 404 })
    return Response.json({})
  })
  assert.deepEqual(await (await send(broadcast)).json(),
    { ok: false, sentCount: 1, failedCount: 3, totalMatched: 4 })
  assert.equal(removed.length, 1)
  assert.equal(removed[0].searchParams.get('currentDocument.updateTime'), '2026-01-01T00:00:00Z')
  assert.ok(removed[0].pathname.endsWith('/stale'))
})
