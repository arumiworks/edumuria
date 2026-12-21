import assert from 'node:assert/strict'
import test from 'node:test'
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose'
import { planRecords } from '../../../scripts/rekonsiliasi/plan.mjs'
import app from '../../../worker/index.ts'

const aruna = 'aruna'
const bayu = 'bayu'
const year = '2026/2027'
const version = '1'
const placement = (id, school = aruna, period = year) => ({
  source: 'class_rosters', id, school, period, version,
})

test('S11 menyimpan nama satu huruf, nomor asal, dua orang tua, dan riwayat kelas', () => {
  const classOne = { ...placement('kelas-1'), data: { classId: 'kelas-1' } }
  const classTwo = { ...placement('kelas-2', aruna, '2027/2028'), data: { classId: 'kelas-2' } }
  const original = {
    id: 'siswa-rekaan-1', nama: 'A', nis: '0007', nisn: '0000000008',
    ayah: 'Tegar', ibu: 'Embun', wali: '', kolomBaru: { hadir: false, catatan: null, jumlah: 0 },
  }
  const initial = {
    ...placement('kelas-1/siswa-rekaan-1'),
    data: { ...original, active: false },
    refs: [classOne],
  }
  const nextYear = {
    ...placement('kelas-2/siswa-rekaan-1', aruna, '2027/2028'),
    data: { ...original, active: true },
    refs: [classTwo, initial],
  }
  const sameName = { ...placement('kelas-1/siswa-rekaan-2'), data: { nama: 'A', nisn: '0000000012' } }
  const otherSchool = { ...placement('kelas-1/siswa-rekaan-1', bayu), data: original }
  const input = [classOne, classTwo, initial, nextYear, sameName, otherSchool]
  const first = planRecords(input)
  assert.deepEqual(first.counts, { source: 6, same: 0, create: 6, blocked: 0 })
  const [,, initialEntry, nextEntry, sameNameEntry, otherSchoolEntry] = first.entries
  assert.deepEqual(initialEntry.record.data, initial.data)
  assert.deepEqual(nextEntry.record.data, nextYear.data)
  assert.deepEqual(nextEntry.record.refs, [first.entries[1].key, initialEntry.key])
  assert.equal(Object.hasOwn(initialEntry.record.data, 'foto'), false)
  assert.equal(new Set([initialEntry.key, nextEntry.key, sameNameEntry.key, otherSchoolEntry.key]).size, 4)
  const current = new Map(first.entries.map(({ key, record }) => [key, record]))
  const repeated = planRecords(input, current)
  assert.deepEqual(repeated.counts, { source: 6, same: 6, create: 0, blocked: 0 })
  assert.deepEqual(repeated.entries, [])

  const revised = { ...initial, data: { ...initial.data, nama: 'R' } }
  assert.equal(planRecords([revised], current).counts.blocked, 1)
  assert.equal(current.get(initialEntry.key).data.nama, 'A')
})

test('S11 menahan benturan identitas dan hubungan lintas sekolah', () => {
  const a = { ...placement('kelas-1/siswa-rekaan-3'), data: { nama: 'A', nisn: '0000000011' } }
  const conflict = { ...a, data: { nama: 'A', nisn: '0000000022' } }
  const linked = { ...placement('mutasi-rekaan'), data: { kind: 'kelas' }, refs: [a] }
  const outsideSchool = { ...placement('kelas-1/siswa-rekaan-4', bayu), data: {}, refs: [a] }
  const result = planRecords([a, conflict, linked, outsideSchool])
  assert.deepEqual(result.counts, { source: 4, same: 0, create: 0, blocked: 4 })
  assert.deepEqual(result.entries, [])
})

test('S02, S09, S10 Hono membaca persetujuan, peran, dan sekolah dari profil saat ini', async t => {
  const project = 'demo-pre02-a'
  const root = `projects/${project}/databases/default/documents`
  const uid = 'pengguna-rekaan'
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
  const jwk = await exportJWK(publicKey)
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'rekaan@example.test', private_key: await exportPKCS8(privateKey), project_id: project,
    }),
  }
  const now = Math.floor(Date.now() / 1000)
  const token = await new SignJWT({
    iss: 'https://securetoken.google.com/' + project, aud: project, sub: uid,
    iat: now, auth_time: now, exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'rekaan' }).sign(privateKey)

  const encode = value => Array.isArray(value)
    ? { arrayValue: { values: value.map(encode) } }
    : { stringValue: value }
  const document = (collection, id, data) => ({
    name: `${root}/${collection}/${id}`,
    updateTime: '2026-01-01T00:00:00Z',
    fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encode(value)])),
  })
  const listCalls = []
  const unexpected = []
  let fetchCalls = 0
  let profile = null
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    fetchCalls++
    const address = new URL(url)
    if (address.origin === 'https://www.googleapis.com' && address.pathname.startsWith('/service_accounts/v1/jwk/')) {
      return Response.json({ keys: [{ ...jwk, kid: 'rekaan', alg: 'RS256', use: 'sig' }] })
    }
    if (address.href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'token-rekaan', expires_in: 900 })
    }
    if (address.origin === 'https://firestore.googleapis.com') {
      assert.equal(options.headers.Authorization, 'Bearer token-rekaan')
      const path = address.pathname.replace(`/v1/${root}`, '')
      if (path === '/users/' + uid) {
        return profile ? Response.json(document('users', uid, profile)) : new Response(null, { status: 404 })
      }
      if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
      if (path === ':runQuery') {
        const { structuredQuery } = JSON.parse(options.body)
        assert.equal(structuredQuery.from[0].collectionId, 'students')
        listCalls.push(structuredQuery.where.fieldFilter.value.stringValue)
        return Response.json([
          { document: document('students', 'siswa-aruna', { npsn: aruna, nama: 'Bintang' }) },
          { document: document('students', 'siswa-bayu', { npsn: bayu, nama: 'Langit' }) },
        ])
      }
    }
    unexpected.push(address.pathname)
    return new Response(null, { status: 500 })
  })

  const request = (body, authorized = true) => app.request('https://edumuria.test/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(authorized ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  }, env)
  const list = (npsn, authorized) => request({ action: 'list', collection: 'students', npsn }, authorized)
  assert.equal((await list(aruna, false)).status, 401)
  assert.equal(fetchCalls, 0)
  assert.equal((await list(aruna)).status, 403)
  for (const approvalStatus of ['pending', 'disabled', 'rejected']) {
    profile = { approvalStatus, npsn: aruna, role: 'Guru Kelas' }
    assert.equal((await list(aruna)).status, 403)
  }
  assert.deepEqual(listCalls, [])

  profile = { approvalStatus: 'approved', npsn: aruna, role: 'Pengawas', binaanNpsn: [bayu] }
  for (const school of [aruna, bayu]) assert.equal((await list(school)).status, 200)
  assert.deepEqual(listCalls, [aruna, bayu])

  profile = { ...profile, role: 'Guru Mapel' }
  const arunaRows = await list(aruna)
  assert.deepEqual((await arunaRows.json()).rows.map(row => row.id), ['siswa-aruna'])
  const denied = await list(bayu)
  assert.equal(denied.status, 403)
  assert.doesNotMatch(await denied.text(), /Langit|siswa-bayu/)
  assert.deepEqual(listCalls, [aruna, bayu, aruna])

  const selfUpgrade = await request({ action: 'commit', changes: [{
    collection: 'users', id: uid, op: 'update', data: { role: 'Super Admin', approvalStatus: 'approved' },
  }] })
  assert.equal(selfUpgrade.status, 403)
  assert.deepEqual(unexpected, [])
})
