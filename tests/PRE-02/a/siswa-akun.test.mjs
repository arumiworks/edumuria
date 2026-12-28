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

const sharedAuth = (async () => {
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
  return {
    privateKey,
    jwk: await exportJWK(publicKey),
    pkcs8: await exportPKCS8(privateKey),
  }
})()

const encodeFirestoreValue = value => {
  if (value === null) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') return { integerValue: String(value) }
  if (typeof value === 'string') return { stringValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeFirestoreValue) } }
  return {
    mapValue: {
      fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encodeFirestoreValue(v)])),
    },
  }
}

const makeFirestoreDocument = (root, collection, id, data) => ({
  name: `${root}/${collection}/${id}`,
  updateTime: '2026-01-01T00:00:00Z',
  fields: Object.fromEntries(Object.entries(data).map(([key, value]) => [key, encodeFirestoreValue(value)])),
})

const extractFieldFilters = where => {
  if (!where) return []
  if (where.fieldFilter) return [where.fieldFilter]
  if (where.compositeFilter) return where.compositeFilter.filters.map(item => item.fieldFilter)
  return []
}

const decodeFilterLiteral = value => {
  if ('stringValue' in value) return value.stringValue
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  return undefined
}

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
  const { privateKey, jwk, pkcs8 } = await sharedAuth
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'rekaan@example.test', private_key: pkcs8, project_id: project,
    }),
  }
  const now = Math.floor(Date.now() / 1000)
  const token = await new SignJWT({
    iss: 'https://securetoken.google.com/' + project, aud: project, sub: uid,
    iat: now, auth_time: now, exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'rekaan' }).sign(privateKey)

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
        return profile ? Response.json(makeFirestoreDocument(root, 'users', uid, profile)) : new Response(null, { status: 404 })
      }
      if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
      if (path === ':runQuery') {
        const { structuredQuery } = JSON.parse(options.body)
        assert.equal(structuredQuery.from[0].collectionId, 'students')
        listCalls.push(structuredQuery.where.fieldFilter.value.stringValue)
        return Response.json([
          { document: makeFirestoreDocument(root, 'students', 'siswa-aruna', { npsn: aruna, nama: 'Bintang' }) },
          { document: makeFirestoreDocument(root, 'students', 'siswa-bayu', { npsn: bayu, nama: 'Langit' }) },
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

test('PRE-02-A Hono membatasi pre02_student_placements dan pre02_review_queue lintas peran, sekolah, dan isTestScope', async t => {
  const project = 'demo-pre02-a'
  const root = `projects/${project}/databases/default/documents`
  const { privateKey, jwk, pkcs8 } = await sharedAuth
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'rekaan@example.test', private_key: pkcs8, project_id: project,
    }),
  }
  const now = Math.floor(Date.now() / 1000)
  const signFor = sub => new SignJWT({
    iss: 'https://securetoken.google.com/' + project, aud: project, sub,
    iat: now, auth_time: now, exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'rekaan' }).sign(privateKey)

  const profiles = {
    'admin-rekaan': { approvalStatus: 'approved', role: 'Super Admin', npsn: aruna },
    'kepsek-aruna': { approvalStatus: 'approved', role: 'Kepala Sekolah', npsn: aruna },
    'guru-aruna': { approvalStatus: 'approved', role: 'Guru Kelas', npsn: aruna },
    'pengawas-aruna': { approvalStatus: 'approved', role: 'Pengawas', npsn: aruna, binaanNpsn: [] },
    'pengawas-binaan': { approvalStatus: 'approved', role: 'Pengawas', npsn: aruna, binaanNpsn: [bayu] },
  }
  const tokens = Object.fromEntries(
    await Promise.all(Object.keys(profiles).map(async uid => [uid, await signFor(uid)])),
  )

  const collections = {
    pre02_student_placements: [
      {
        id: 'penempatan-aruna-sah',
        data: {
          npsn: aruna, nama: 'Bintang', nis: '0012', nisn: '0012345678',
          ayah: 'Damar', ibu: 'Ratih', wali: '', operationalStudentDocId: 'stu_aruna__1__1',
          needsReview: false, isTestScope: false,
        },
      },
      {
        id: 'penempatan-aruna-tinjau',
        data: {
          npsn: aruna, nama: 'A', nis: '0099', nisn: '0099887766',
          ayah: 'Surya', ibu: 'Nirmala', wali: '',
          needsReview: true, reviewReason: 'one_char_name', isTestScope: false,
        },
      },
      {
        id: 'penempatan-aruna-uji',
        data: {
          npsn: aruna, nama: 'Uji', nis: '0001', nisn: '0000000001',
          needsReview: false, isTestScope: true,
        },
      },
      {
        id: 'penempatan-bayu-sah',
        data: {
          npsn: bayu, nama: 'Langit', nis: '0021', nisn: '0021345678',
          needsReview: false, isTestScope: false,
        },
      },
      {
        id: 'penempatan-bayu-tinjau',
        data: {
          npsn: bayu, nama: 'B', nis: '0022', nisn: '0022345678',
          needsReview: true, isTestScope: false,
        },
      },
    ],
    pre02_review_queue: [
      {
        id: 'tinjau-aruna-siswa',
        data: { npsn: aruna, category: 'one_char_student', targetId: 'penempatan-aruna-tinjau', isTestScope: false },
      },
      {
        id: 'tinjau-aruna-uji',
        data: { npsn: aruna, category: 'test_scope_review', isTestScope: true },
      },
      {
        id: 'tinjau-bayu-akun',
        data: { npsn: bayu, category: 'unmatched_auth_profile', isTestScope: false },
      },
    ],
  }

  const unexpected = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const address = new URL(url)
    if (address.origin === 'https://www.googleapis.com' && address.pathname.startsWith('/service_accounts/v1/jwk/')) {
      return Response.json({ keys: [{ ...jwk, kid: 'rekaan', alg: 'RS256', use: 'sig' }] })
    }
    if (address.href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'token-rekaan', expires_in: 900 })
    }
    if (address.origin === 'https://firestore.googleapis.com') {
      const path = address.pathname.replace(`/v1/${root}`, '')
      if (path.startsWith('/users/')) {
        const uid = decodeURIComponent(path.slice('/users/'.length))
        return profiles[uid]
          ? Response.json(makeFirestoreDocument(root, 'users', uid, profiles[uid]))
          : new Response(null, { status: 404 })
      }
      if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
      if (path === ':runQuery') {
        const { structuredQuery } = JSON.parse(options.body)
        const col = structuredQuery.from[0].collectionId
        const filters = extractFieldFilters(structuredQuery.where)
        const rows = (collections[col] ?? []).filter(entry =>
          filters.every(f => entry.data[f.field.fieldPath] === decodeFilterLiteral(f.value)))
        return Response.json(rows.map(entry => ({ document: makeFirestoreDocument(root, col, entry.id, entry.data) })))
      }
      const match = /^\/([^/]+)\/([^/]+)$/.exec(path)
      if (match) {
        const [, col, id] = match.map(decodeURIComponent)
        const found = (collections[col] ?? []).find(entry => entry.id === id)
        return found
          ? Response.json(makeFirestoreDocument(root, col, found.id, found.data))
          : new Response(null, { status: 404 })
      }
    }
    unexpected.push(address.pathname)
    return new Response(null, { status: 500 })
  })

  const callAs = (uid, body) => app.request('https://edumuria.test/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tokens[uid] },
    body: JSON.stringify(body),
  }, env)
  const idsOf = async response => (await response.json()).rows.map(row => row.id)

  // Super Admin membaca lintas sekolah termasuk needsReview dan isTestScope
  const adminAllPlacements = await callAs('admin-rekaan', { action: 'list', collection: 'pre02_student_placements' })
  assert.equal(adminAllPlacements.status, 200)
  const adminRows = (await adminAllPlacements.json()).rows
  assert.deepEqual(adminRows.map(row => row.id), [
    'penempatan-aruna-sah', 'penempatan-aruna-tinjau', 'penempatan-aruna-uji',
    'penempatan-bayu-sah', 'penempatan-bayu-tinjau',
  ])
  assert.equal(adminRows[0].data.nis, '0012')
  assert.equal(adminRows[0].data.nisn, '0012345678')
  assert.equal(adminRows[0].data.ayah, 'Damar')
  assert.equal(adminRows[0].data.ibu, 'Ratih')
  assert.equal(adminRows[0].data.wali, '')

  // Kepala Sekolah membaca needsReview: true di sekolah sendiri, tidak melihat isTestScope, dan ditolak di sekolah lain
  const kepsekAruna = await callAs('kepsek-aruna', { action: 'list', collection: 'pre02_student_placements', npsn: aruna })
  assert.equal(kepsekAruna.status, 200)
  assert.deepEqual(await idsOf(kepsekAruna), ['penempatan-aruna-sah', 'penempatan-aruna-tinjau'])
  const kepsekGetReview = await callAs('kepsek-aruna', {
    action: 'get', collection: 'pre02_student_placements', id: 'penempatan-aruna-tinjau',
  })
  assert.equal(kepsekGetReview.status, 200)
  assert.equal((await callAs('kepsek-aruna', {
    action: 'get', collection: 'pre02_student_placements', id: 'penempatan-aruna-uji',
  })).status, 403)
  const kepsekBayu = await callAs('kepsek-aruna', { action: 'list', collection: 'pre02_student_placements', npsn: bayu })
  assert.equal(kepsekBayu.status, 403)
  assert.doesNotMatch(await kepsekBayu.text(), /Langit|penempatan-bayu/)

  // Guru Kelas hanya membaca penempatan needsReview: false di sekolah sendiri
  const guruAruna = await callAs('guru-aruna', { action: 'list', collection: 'pre02_student_placements', npsn: aruna })
  assert.equal(guruAruna.status, 200)
  assert.deepEqual(await idsOf(guruAruna), ['penempatan-aruna-sah'])
  assert.equal((await callAs('guru-aruna', {
    action: 'get', collection: 'pre02_student_placements', id: 'penempatan-aruna-tinjau',
  })).status, 403)
  assert.equal((await callAs('guru-aruna', {
    action: 'list', collection: 'pre02_student_placements', npsn: bayu,
  })).status, 403)

  // Pengawas hanya membaca penempatan needsReview: false dalam cakupan sekolah binaannya
  assert.equal((await callAs('pengawas-aruna', {
    action: 'list', collection: 'pre02_student_placements', npsn: bayu,
  })).status, 403)
  const pengawasAruna = await callAs('pengawas-binaan', {
    action: 'list', collection: 'pre02_student_placements', npsn: aruna,
  })
  assert.deepEqual(await idsOf(pengawasAruna), ['penempatan-aruna-sah'])
  const pengawasBayu = await callAs('pengawas-binaan', {
    action: 'list', collection: 'pre02_student_placements', npsn: bayu,
  })
  assert.deepEqual(await idsOf(pengawasBayu), ['penempatan-bayu-sah'])

  // pre02_review_queue hanya Super Admin dan Kepala Sekolah pada sekolah sendiri (tanpa isTestScope)
  const adminQueue = await callAs('admin-rekaan', { action: 'list', collection: 'pre02_review_queue' })
  assert.deepEqual(await idsOf(adminQueue), ['tinjau-aruna-siswa', 'tinjau-aruna-uji', 'tinjau-bayu-akun'])

  const kepsekQueue = await callAs('kepsek-aruna', { action: 'list', collection: 'pre02_review_queue', npsn: aruna })
  assert.equal(kepsekQueue.status, 200)
  assert.deepEqual(await idsOf(kepsekQueue), ['tinjau-aruna-siswa'])
  assert.equal((await callAs('kepsek-aruna', {
    action: 'list', collection: 'pre02_review_queue', npsn: bayu,
  })).status, 403)
  assert.equal((await callAs('kepsek-aruna', {
    action: 'get', collection: 'pre02_review_queue', id: 'tinjau-aruna-uji',
  })).status, 403)

  for (const uid of ['guru-aruna', 'pengawas-binaan']) {
    assert.equal((await callAs(uid, { action: 'list', collection: 'pre02_review_queue', npsn: aruna })).status, 403)
    assert.equal((await callAs(uid, {
      action: 'get', collection: 'pre02_review_queue', id: 'tinjau-aruna-siswa',
    })).status, 403)
  }
  assert.deepEqual(unexpected, [])
})

test('PRE-02-A Hono melindungi pre02_source_records dan menolak seluruh commit pada koleksi pre02_*', async t => {
  const project = 'demo-pre02-a'
  const root = `projects/${project}/databases/default/documents`
  const { privateKey, jwk, pkcs8 } = await sharedAuth
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'rekaan@example.test', private_key: pkcs8, project_id: project,
    }),
  }
  const now = Math.floor(Date.now() / 1000)
  const signFor = sub => new SignJWT({
    iss: 'https://securetoken.google.com/' + project, aud: project, sub,
    iat: now, auth_time: now, exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'rekaan' }).sign(privateKey)

  const profiles = {
    'admin-rekaan': { approvalStatus: 'approved', role: 'Super Admin', npsn: aruna },
    'kepsek-aruna': { approvalStatus: 'approved', role: 'Kepala Sekolah', npsn: aruna },
    'guru-aruna': { approvalStatus: 'approved', role: 'Guru Kelas', npsn: aruna },
    'pengawas-binaan': { approvalStatus: 'approved', role: 'Pengawas', npsn: aruna, binaanNpsn: [bayu] },
  }
  const tokens = Object.fromEntries(
    await Promise.all(Object.keys(profiles).map(async uid => [uid, await signFor(uid)])),
  )

  const sourceRecords = [
    {
      id: 'profil-auth-aruna',
      data: { npsn: aruna, sourceGroup: 'auth_profiles', legacyRole: 'Guru Umum', isTestScope: false },
    },
    {
      id: 'pengguna-rtdb-aruna',
      data: { npsn: aruna, sourceGroup: 'users_tanpa_kredensial', username: 'guru.aruna', isTestScope: false },
    },
    {
      id: 'roster-aruna-1',
      data: { npsn: aruna, sourceGroup: 'class_rosters', classId: 'kelas-1', isTestScope: false },
    },
    {
      id: 'roster-aruna-uji',
      data: { npsn: aruna, sourceGroup: 'class_rosters', classId: 'kelas-uji', isTestScope: true },
    },
    {
      id: 'roster-bayu-1',
      data: { npsn: bayu, sourceGroup: 'class_rosters', classId: 'kelas-1', isTestScope: false },
    },
  ]

  let commitCalls = 0
  const unexpected = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const address = new URL(url)
    if (address.origin === 'https://www.googleapis.com' && address.pathname.startsWith('/service_accounts/v1/jwk/')) {
      return Response.json({ keys: [{ ...jwk, kid: 'rekaan', alg: 'RS256', use: 'sig' }] })
    }
    if (address.href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'token-rekaan', expires_in: 900 })
    }
    if (address.origin === 'https://firestore.googleapis.com') {
      const path = address.pathname.replace(`/v1/${root}`, '')
      if (path === ':commit') {
        commitCalls++
        return Response.json({ writeResults: [] })
      }
      if (path.startsWith('/users/')) {
        const uid = decodeURIComponent(path.slice('/users/'.length))
        return profiles[uid]
          ? Response.json(makeFirestoreDocument(root, 'users', uid, profiles[uid]))
          : new Response(null, { status: 404 })
      }
      if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
      if (path === ':runQuery') {
        const { structuredQuery } = JSON.parse(options.body)
        assert.equal(structuredQuery.from[0].collectionId, 'pre02_source_records')
        const filters = extractFieldFilters(structuredQuery.where)
        const rows = sourceRecords.filter(entry =>
          filters.every(f => entry.data[f.field.fieldPath] === decodeFilterLiteral(f.value)))
        return Response.json(rows.map(entry => ({
          document: makeFirestoreDocument(root, 'pre02_source_records', entry.id, entry.data),
        })))
      }
      const match = /^\/pre02_source_records\/([^/]+)$/.exec(path)
      if (match) {
        const id = decodeURIComponent(match[1])
        const found = sourceRecords.find(entry => entry.id === id)
        return found
          ? Response.json(makeFirestoreDocument(root, 'pre02_source_records', found.id, found.data))
          : new Response(null, { status: 404 })
      }
    }
    unexpected.push(address.pathname)
    return new Response(null, { status: 500 })
  })

  const callAs = (uid, body) => app.request('https://edumuria.test/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tokens[uid] },
    body: JSON.stringify(body),
  }, env)
  const idsOf = async response => (await response.json()).rows.map(row => row.id)

  // Super Admin dapat membaca auth_profiles, users_tanpa_kredensial, dan seluruh class_rosters termasuk isTestScope
  assert.deepEqual(await idsOf(await callAs('admin-rekaan', {
    action: 'list', collection: 'pre02_source_records', sourceGroup: 'auth_profiles',
  })), ['profil-auth-aruna'])
  assert.deepEqual(await idsOf(await callAs('admin-rekaan', {
    action: 'list', collection: 'pre02_source_records', sourceGroup: 'users_tanpa_kredensial',
  })), ['pengguna-rtdb-aruna'])
  assert.deepEqual(await idsOf(await callAs('admin-rekaan', {
    action: 'list', collection: 'pre02_source_records', sourceGroup: 'class_rosters',
  })), ['roster-aruna-1', 'roster-aruna-uji', 'roster-bayu-1'])

  // Kepala Sekolah dan Guru Kelas ditolak untuk auth_profiles & users_tanpa_kredensial, tetapi membaca class_rosters non-uji sekolah sendiri
  for (const uid of ['kepsek-aruna', 'guru-aruna']) {
    for (const sourceGroup of ['auth_profiles', 'users_tanpa_kredensial']) {
      assert.equal((await callAs(uid, {
        action: 'list', collection: 'pre02_source_records', npsn: aruna, sourceGroup,
      })).status, 403)
    }
    assert.equal((await callAs(uid, {
      action: 'get', collection: 'pre02_source_records', id: 'profil-auth-aruna',
    })).status, 403)

    const ownRosters = await callAs(uid, {
      action: 'list', collection: 'pre02_source_records', npsn: aruna, sourceGroup: 'class_rosters',
    })
    assert.equal(ownRosters.status, 200)
    assert.deepEqual(await idsOf(ownRosters), ['roster-aruna-1'])

    const unfiltered = await callAs(uid, {
      action: 'list', collection: 'pre02_source_records', npsn: aruna,
    })
    assert.equal(unfiltered.status, 200)
    assert.deepEqual(await idsOf(unfiltered), ['roster-aruna-1'])

    assert.equal((await callAs(uid, {
      action: 'list', collection: 'pre02_source_records', npsn: bayu, sourceGroup: 'class_rosters',
    })).status, 403)
  }

  // Pengawas ditolak untuk auth_profiles dan class_rosters
  assert.equal((await callAs('pengawas-binaan', {
    action: 'list', collection: 'pre02_source_records', npsn: aruna, sourceGroup: 'auth_profiles',
  })).status, 403)
  for (const school of [aruna, bayu]) {
    assert.equal((await callAs('pengawas-binaan', {
      action: 'list', collection: 'pre02_source_records', npsn: school, sourceGroup: 'class_rosters',
    })).status, 403)
  }
  assert.equal((await callAs('pengawas-binaan', {
    action: 'get', collection: 'pre02_source_records', id: 'roster-aruna-1',
  })).status, 403)
  assert.deepEqual(await idsOf(await callAs('pengawas-binaan', {
    action: 'list', collection: 'pre02_source_records', npsn: aruna,
  })), [])

  // Seluruh percobaan commit dari klien ke koleksi pre02_* ditolak (403) untuk semua peran
  const targetCollections = ['pre02_student_placements', 'pre02_review_queue', 'pre02_source_records']
  for (const uid of Object.keys(profiles)) {
    for (const collection of targetCollections) {
      for (const op of ['create', 'update', 'delete']) {
        const res = await callAs(uid, {
          action: 'commit',
          changes: [{
            collection,
            id: 'rekaman-rekaan',
            op,
            ...(op === 'delete' ? {} : { data: { npsn: aruna, nama: 'Ubah' } }),
          }],
        })
        assert.equal(res.status, 403)
      }
    }
  }
  assert.equal(commitCalls, 0)
  assert.deepEqual(unexpected, [])
})
