import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose'
import app from '../../../worker/index.ts'
import {
  canonicalDigest,
  DEFAULT_MAX_INLINE_BYTES,
  reassembleStructuredRecord,
  splitStructuredRecord,
} from '../../../scripts/rekonsiliasi/chunking.mjs'
import { planRecords } from '../../../scripts/rekonsiliasi/plan.mjs'
import { compareAttendance, summarizeActivity } from './snapshot-audit.mjs'

const aruna = { school: 'aruna', period: '2026/2027' }
const bayu = { school: 'bayu', period: '2026/2027' }
const past = { school: 'aruna', period: '2025/2026' }

function restoredState(records) {
  const plan = planRecords(records)
  assert.deepEqual(plan.counts, { source: records.length, create: records.length, same: 0, blocked: 0 })
  return new Map(plan.entries.map(({ key, record }) => [key, record]))
}

test('S37 memakai 45 tanggal aktif untuk rincian terbaru dan memulihkan 46 tanggal penuh', () => {
  const source = {}
  const firstDate = Date.UTC(2026, 6, 20)
  for (let offset = 0; offset < 47; offset++) {
    const date = new Date(firstDate + offset * 86400000).toISOString().slice(0, 10)
    source[date] = offset === 40 ? {} : {
      guru1: { attendanceFilled: true, hadir: 0, catatan: 'A26' },
    }
  }
  source['2026-09-04'].guru2 = { attendanceFilled: false, hadir: '0', catatan: '' }
  assert.deepEqual(summarizeActivity(source), {
    dayKeys: 47, emptyDays: 1, activeDays: 46, events: 47, recentDays: 45, recentEvents: 46, reduced: 1,
  })
  for (const count of [44, 45]) {
    const days = Object.entries(source).filter(([, events]) => Object.keys(events).length)
    const activity = summarizeActivity(Object.fromEntries(days.slice(0, count)))
    assert.equal(activity.recentDays, count)
    assert.equal(activity.reduced, 0)
  }

  const rows = Object.entries(source).flatMap(([date, events]) =>
    Object.entries(events).map(([actor, data]) => ({
      ...aruna, source: 'daily_activity', id: `${date}/${actor}`, version: '1', data,
    })),
  )
  const oldest = rows[0]
  rows.push({ ...oldest, ...bayu, data: { catatan: 'B26' } })
  rows.push({ ...oldest, ...past, id: '2025-07-21/guru1', data: { catatan: 'A25' } })
  const restored = restoredState(rows)
  assert.equal(restored.size, 49)
  for (const scope of [aruna, bayu, past]) {
    const found = [...restored.values()].filter(row =>
      row.identity.school === scope.school && row.identity.period === scope.period,
    )
    assert.equal(found.length, scope === aruna ? 47 : 1)
    const expected = rows.filter(row => row.school === scope.school && row.period === scope.period)
    assert.deepEqual(found.map(row => row.data), expected.map(row => row.data))
  }
  const retry = planRecords(rows, restored)
  assert.deepEqual(retry.counts, { source: 49, same: 49, create: 0, blocked: 0 })
  assert.equal(retry.entries.length, 0)
})

test('S18 menelusuri koreksi berulang dan menyimpan bentuk larik serta awal yang tidak diketahui', () => {
  const tgl = '2026-07-20'
  const day = (status, mapel = 'IPA') => ({ tgl, mapel, data: { R1: status } })
  const parent = {
    ...aruna, source: 'kelas_admin_sections', id: '4A/attendance', version: '3',
    data: { absensi: [day('I'), day('H', 'Seni')] },
  }
  const event = {
    institutionId: aruna.school, academicYear: aruna.period, parentDocumentId: '4A',
    sectionDocumentId: parent.id,
  }
  const first = {
    ...event, _id: 'koreksi-1', revision: 1, createdAt: '2026-07-20T09:00:00Z',
    before: null, after: [day('H'), day('H', 'Seni')],
  }
  const second = {
    ...event, _id: 'koreksi-2', revision: 2, createdAt: '2026-07-20T10:00:00Z',
    before: day('H'), after: day('S'),
  }
  const third = {
    ...event, _id: 'koreksi-3', revision: 3, createdAt: '2026-07-20T11:00:00Z',
    before: day('S'), after: day('I'),
  }
  const current = {
    ...event, _id: parent.id, sectionType: 'attendance', absensi: parent.data.absensi,
  }
  const history = [third, first, second]
  const audited = compareAttendance(history, [current])
  assert.equal(audited.chain.sameRecord, 2)
  assert.equal(audited.chain.differentData, 0)
  assert.equal(audited.links.finalSameData, 2)
  assert.equal(audited.shapes.arrayAfterRecords, 2)
  assert.equal(audited.shapes.both, 2)

  const rows = history.map(data => ({
    ...aruna, source: 'attendance_history', id: data._id, version: String(data.revision), data, refs: [parent],
  }))
  const restored = restoredState([parent, ...rows])
  const track = [...restored.values()].filter(row => row.identity.source === 'attendance_history')
    .map(row => row.data).sort((a, b) => a.revision - b.revision)
  assert.deepEqual(track, [first, second, third])
  assert.equal(track[0].before, null)

  const stale = { ...third, before: day('H') }
  assert.equal(compareAttendance([first, second, stale], [current]).chain.differentData, 1)
  const changed = { ...rows[0], data: stale }
  assert.equal(planRecords([changed], restored).counts.blocked, 1)
  assert.equal(planRecords([{ ...rows[0], ...bayu }], restored).counts.blocked, 1)
})

test('S14–S16 mempertahankan master, perubahan lokal, jenis bagian dan kunci Promes', () => {
  const masterV1 = {
    ...aruna, source: 'academic_curriculum_versions', id: 'IPA-4A', version: '1',
    data: { label: 'Air', jp: 2 },
  }
  const masterV2 = { ...masterV1, version: '2', data: { label: 'Air', jp: 3 } }
  const parent = {
    ...aruna, source: 'kelas_admin', id: '4A', version: '1', refs: [masterV1],
    data: { curriculumOverrides: { CP1: { value: 'Hujan' }, CP2: { deleted: true }, __plans: {} } },
  }
  const promes = {
    ...aruna, source: 'kelas_admin_sections', id: '4A/promes1004', version: '1', refs: [parent],
    data: { sectionType: 'promes1004', weekly: [{ day: '2026-07-20', jp: 2 }], planSnapshot: { label: 'Air' }, lockedAt: 1784340000000 },
  }
  const journal = {
    ...promes, id: '4A/learning2', data: { sectionType: 'learning2', jurnal: [{ label: 'Air' }] },
  }
  const restored = restoredState([masterV1, masterV2, parent, promes, journal])
  const v2 = { ...promes, version: '2', refs: [parent, masterV2],
    data: { sectionType: 'promes1004', weekly: [{ day: '2026-08-03', jp: 3 }], planSnapshot: { label: 'Air' } },
  }
  const overwrite = { ...promes, data: { ...promes.data, weekly: v2.data.weekly } }
  assert.equal(planRecords([overwrite], restored).counts.blocked, 1)
  const revision = planRecords([v2], restored)
  assert.equal(revision.counts.create, 1)
  const next = new Map(restored)
  for (const { key, record } of revision.entries) next.set(key, record)
  assert.equal(planRecords([masterV1, masterV2, parent, promes, journal, v2], next).counts.same, 6)
  assert.equal([...next.values()].find(row => row.identity.id === journal.id).data.sectionType, 'learning2')
  assert.equal(Object.hasOwn(journal.data, 'weekly'), false)
  assert.equal(planRecords([{ ...v2, ...bayu }], restored).counts.blocked, 1)
})

test('S23 dan S25 membedakan bidang absen, wadah kosong, nilai nol dan notulen instansi', () => {
  const roster = { ...aruna, source: 'class_rosters', id: '4A', version: '1', data: {} }
  const rows = [
    roster,
    { ...roster, version: '2', data: { openingBalances: {} } },
    { ...roster, version: '3', data: { openingBalances: { R1: 0, R2: '0' } } },
    { ...past, source: 'kelas_admin_sections', id: 'rapat-1', version: '1', data: { notulen: [] } },
    { ...past, source: 'institution_notulen', id: 'rapat-1', version: '1', data: { peserta: [], keputusan: '' } },
  ]
  const current = restoredState(rows)
  assert.deepEqual([...current.values()].map(row => row.data), rows.map(row => row.data))
  const changed = { ...rows[2], data: { openingBalances: { R1: '0', R2: '0' } } }
  assert.equal(planRecords([changed], current).counts.blocked, 1)
  assert.equal(planRecords(rows, current).counts.same, 5)
})

test('pemecahan dan penyatuan ulang dokumen besar kelas_admin_sections menjaga promes1004, notulen kosong dan tipe nilai mentah', () => {
  const weekly = Array.from({ length: 242 }, (_, idx) => ({
    mingguKe: idx + 1,
    jp: idx % 5 === 0 ? 0 : 2,
    efektif: idx % 7 !== 0,
    catatan: idx % 3 === 0 ? '' : `Materi pekan ${idx + 1} ${'Rencana pembelajaran terpadu '.repeat(35)}`,
    lampiran: idx % 4 === 0 ? null : `rpp-${idx + 1}`,
  }))
  const largeSection = {
    sectionType: 'promes1004',
    institutionId: aruna.school,
    academicYear: aruna.period,
    parentDocumentId: '4A',
    classId: '4A',
    lockedAt: 1784340000000,
    revisiTambahan: 0,
    arsipLama: false,
    keteranganKosong: '',
    tautanCadangan: null,
    notulen: [],
    planSnapshot: {
      curriculumVersionId: 'IPA-4A-v2',
      totalJp: 0,
      published: false,
      catatanKepala: '',
      dokumenPengesahan: null,
    },
    weekly,
  }
  const meta = {
    sourceGroup: 'kelas_admin_sections',
    npsn: aruna.school,
    institutionId: aruna.school,
    academicYear: aruna.period,
    isTestScope: false,
  }

  const split = splitStructuredRecord('sec_aruna_4A_promes1004', meta, largeSection)
  assert.ok(split.header.data.payloadBytes > DEFAULT_MAX_INLINE_BYTES)
  assert.equal(split.header.data.chunked, true)
  assert.ok(split.chunks.length >= 2)
  assert.equal(Object.hasOwn(split.header.data, 'rawData'), false)
  for (const [idx, chunk] of split.chunks.entries()) {
    assert.equal(chunk.data.parentId, 'sec_aruna_4A_promes1004')
    assert.equal(chunk.data.partIndex, idx)
    assert.equal(chunk.data.partCount, split.chunks.length)
    assert.equal(chunk.data.sourceGroup, 'kelas_admin_sections')
    assert.equal(chunk.data.npsn, aruna.school)
  }

  const rebuilt = reassembleStructuredRecord(split.header.data, [...split.chunks].reverse())
  assert.deepEqual(rebuilt, largeSection)
  assert.equal(canonicalDigest(rebuilt), split.header.data.payloadSha256)
  assert.deepEqual(rebuilt.notulen, [])
  assert.strictEqual(rebuilt.revisiTambahan, 0)
  assert.strictEqual(rebuilt.arsipLama, false)
  assert.strictEqual(rebuilt.keteranganKosong, '')
  assert.strictEqual(rebuilt.tautanCadangan, null)
  assert.strictEqual(rebuilt.lockedAt, 1784340000000)
  assert.equal(rebuilt.weekly.length, 242)
  assert.equal(Object.hasOwn(rebuilt, 'jurnal'), false)

  assert.throws(() => reassembleStructuredRecord(split.header.data, split.chunks.slice(1)), /Jumlah pecahan tidak cocok/)
  const tampered = split.chunks.map((chunk, idx) => idx === 0
    ? { ...chunk, data: { ...chunk.data, sliceJson: chunk.data.sliceJson + ' ' } }
    : chunk)
  assert.throws(() => reassembleStructuredRecord(split.header.data, tampered), /integritas/)

  const inlineLearning2 = { sectionType: 'learning2', jurnal: [{ label: 'Air', hadir: 0, tuntas: false, catatan: '', berkas: null }] }
  const inlineSplit = splitStructuredRecord('sec_aruna_4A_learning2', meta, inlineLearning2)
  assert.equal(inlineSplit.header.data.chunked, false)
  assert.equal(inlineSplit.chunks.length, 0)
  const rebuiltInline = reassembleStructuredRecord(inlineSplit.header.data)
  assert.deepEqual(rebuiltInline, inlineLearning2)
  assert.equal(Object.hasOwn(rebuiltInline, 'notulen'), false)
  assert.equal(Object.hasOwn(rebuiltInline, 'weekly'), false)
})

test('Hono /api/data membatasi pre02_daily_activity pada 47 tanggal menurut peran, pelaku, sekolah, isTestScope dan menolak commit', async t => {
  const project = 'demo-pre02-c-hono'
  const root = `projects/${project}/databases/default/documents`
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
  const jwk = await exportJWK(publicKey)
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'pre02-c@example.test',
      private_key: await exportPKCS8(privateKey),
      project_id: project,
    }),
  }
  const now = Math.floor(Date.now() / 1000)
  const makeToken = sub => new SignJWT({
    iss: 'https://securetoken.google.com/' + project,
    aud: project,
    sub,
    iat: now,
    auth_time: now,
    exp: now + 600,
  }).setProtectedHeader({ alg: 'RS256', kid: 'pre02-c-kid' }).sign(privateKey)

  const encodeVal = v => {
    if (v === null) return { nullValue: null }
    if (typeof v === 'boolean') return { booleanValue: v }
    if (typeof v === 'number') {
      return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
    }
    if (typeof v === 'string') return { stringValue: v }
    if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeVal) } }
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, encodeVal(x)]),
        ),
      },
    }
  }
  const makeDoc = (col, id, raw) => ({
    name: `${root}/${col}/${id}`,
    updateTime: '2026-12-20T00:00:00Z',
    raw,
    fields: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, encodeVal(v)])),
  })

  const profiles = {
    admin: { approvalStatus: 'approved', role: 'Super Admin', npsn: '' },
    kepsekAruna: { approvalStatus: 'approved', role: 'Kepala Sekolah', npsn: 'aruna' },
    pengawasAruna: { approvalStatus: 'approved', role: 'Pengawas', npsn: 'aruna', binaanNpsn: ['aruna'] },
    guruAruna: { approvalStatus: 'approved', role: 'Guru Kelas', npsn: 'aruna', legacyUsername: 'guru_aruna_1' },
    guruBayu: { approvalStatus: 'approved', role: 'Guru Kelas', npsn: 'bayu', legacyUsername: 'guru_bayu_1' },
  }

  const startMs = Date.UTC(2026, 6, 19)
  const activityDocs = []
  // Tanggal ke-0 (di luar jendela 45 tanggal terbaru) milik guru_aruna_2
  const oldestDateGuru2 = new Date(startMs).toISOString().slice(0, 10)
  activityDocs.push(makeDoc('pre02_daily_activity', `act-aruna-${oldestDateGuru2}-g2`, {
    npsn: 'aruna',
    date: oldestDateGuru2,
    actorKey: 'guru_aruna_2',
    inRecent45Window: false,
    isTestScope: false,
    rawEvent: { attendanceFilled: false, hadir: 0, catatan: '', lampiran: null },
  }))
  // 46 tanggal aktif berikutnya milik guru_aruna_1 (1 tanggal di luar jendela 45 + 45 tanggal di dalam jendela 45)
  for (let offset = 1; offset <= 46; offset++) {
    const date = new Date(startMs + offset * 86400000).toISOString().slice(0, 10)
    const inRecent45Window = offset >= 2
    activityDocs.push(makeDoc('pre02_daily_activity', `act-aruna-${date}-g1`, {
      npsn: 'aruna',
      date,
      actorKey: offset === 46 ? 'alias_uid_langsung' : 'guru_aruna_1',
      ...(offset === 46 ? { actorUid: 'guruAruna' } : {}),
      inRecent45Window,
      isTestScope: false,
      rawEvent: {
        attendanceFilled: offset % 2 === 0,
        hadir: offset === 1 ? 0 : 28,
        catatan: offset === 1 ? '' : `Hari-${offset}`,
        lampiran: offset === 1 ? null : 'ok',
      },
    }))
  }
  // Tambahan peristiwa guru_aruna_2 pada tanggal terbaru (47 tanggal aktif, 48 peristiwa operasional di aruna)
  const latestDate = new Date(startMs + 46 * 86400000).toISOString().slice(0, 10)
  activityDocs.push(makeDoc('pre02_daily_activity', `act-aruna-${latestDate}-g2`, {
    npsn: 'aruna',
    date: latestDate,
    actorKey: 'guru_aruna_2',
    inRecent45Window: true,
    isTestScope: false,
    rawEvent: { attendanceFilled: true, hadir: 25, catatan: 'Guru 2', lampiran: null },
  }))
  // 1 peristiwa instansi uji (isTestScope: true) walaupun actorKey & npsn cocok tidak boleh bocor ke laporan sekolah
  activityDocs.push(makeDoc('pre02_daily_activity', 'act-test-scope', {
    npsn: 'aruna',
    date: latestDate,
    actorKey: 'guru_aruna_1',
    inRecent45Window: true,
    isTestScope: true,
    rawEvent: { attendanceFilled: false, hadir: 0, catatan: 'uji', lampiran: null },
  }))
  // 1 peristiwa sekolah lain (bayu)
  activityDocs.push(makeDoc('pre02_daily_activity', 'act-bayu-1', {
    npsn: 'bayu',
    date: latestDate,
    actorKey: 'guru_bayu_1',
    inRecent45Window: true,
    isTestScope: false,
    rawEvent: { attendanceFilled: true, hadir: 19, catatan: 'Bayu', lampiran: null },
  }))

  const store = { pre02_daily_activity: activityDocs }
  const readFilterVal = val => 'stringValue' in val ? val.stringValue
    : 'booleanValue' in val ? val.booleanValue : undefined
  const matchesWhere = (doc, where) => {
    if (!where) return true
    if (where.compositeFilter) return where.compositeFilter.filters.every(f => matchesWhere(doc, f))
    const { field: { fieldPath }, value } = where.fieldFilter
    return doc.raw[fieldPath] === readFilterVal(value)
  }

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const addr = new URL(url)
    if (addr.origin === 'https://www.googleapis.com') {
      return Response.json({ keys: [{ ...jwk, kid: 'pre02-c-kid', alg: 'RS256', use: 'sig' }] })
    }
    if (addr.href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'tok-pre02-c', expires_in: 900 })
    }
    const path = addr.pathname.replace(`/v1/${root}`, '')
    if (path.startsWith('/users/')) {
      const uid = decodeURIComponent(path.slice('/users/'.length))
      return profiles[uid] ? Response.json(makeDoc('users', uid, profiles[uid])) : new Response(null, { status: 404 })
    }
    if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
    if (path === ':runQuery') {
      const { structuredQuery } = JSON.parse(options.body)
      const col = structuredQuery.from[0].collectionId
      const matched = (store[col] ?? [])
        .filter(doc => matchesWhere(doc, structuredQuery.where))
        .slice(0, structuredQuery.limit)
      return Response.json(matched.map(document => ({ document })))
    }
    const [, col, rawId] = path.split('/')
    const id = decodeURIComponent(rawId ?? '')
    const found = (store[col] ?? []).find(d => d.name.endsWith('/' + id))
    return found ? Response.json(found) : new Response(null, { status: 404 })
  })

  const callApi = async (uid, body) => app.request('https://edumuria.test/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await makeToken(uid) },
    body: JSON.stringify(body),
  }, env)

  // Guru Kelas hanya membaca 46 peristiwa miliknya sendiri (termasuk 1 historis inRecent45Window: false), tanpa guru_aruna_2 dan tanpa isTestScope
  const guruRes = await callApi('guruAruna', { action: 'list', collection: 'pre02_daily_activity', npsn: 'aruna' })
  assert.equal(guruRes.status, 200)
  const guruRows = (await guruRes.json()).rows
  assert.equal(guruRows.length, 46)
  assert.equal(guruRows.filter(r => r.data.inRecent45Window === false).length, 1)
  assert.equal(guruRows.filter(r => r.data.inRecent45Window === true).length, 45)
  assert.equal(guruRows.some(r => r.data.actorKey === 'guru_aruna_2'), false)
  assert.equal(guruRows.some(r => r.data.isTestScope === true), false)

  const guruHistoricalId = `act-aruna-${new Date(startMs + 86400000).toISOString().slice(0, 10)}-g1`
  const guruHistGet = await callApi('guruAruna', { action: 'get', collection: 'pre02_daily_activity', id: guruHistoricalId })
  assert.equal(guruHistGet.status, 200)
  const guruHistRow = (await guruHistGet.json()).rows[0]
  assert.equal(guruHistRow.data.inRecent45Window, false)
  assert.deepEqual(guruHistRow.data.rawEvent, {
    attendanceFilled: false,
    hadir: 0,
    catatan: '',
    lampiran: null,
  })

  // Guru Kelas ditolak membaca peristiwa rekan satu sekolah maupun menyaring actorKey guru lain
  assert.equal((await callApi('guruAruna', {
    action: 'get',
    collection: 'pre02_daily_activity',
    id: `act-aruna-${oldestDateGuru2}-g2`,
  })).status, 403)
  const snooped = await (await callApi('guruAruna', {
    action: 'list',
    collection: 'pre02_daily_activity',
    npsn: 'aruna',
    actorKey: 'guru_aruna_2',
  })).json()
  assert.deepEqual(snooped.rows, [])

  // Kepala Sekolah dan Pengawas membaca seluruh 48 peristiwa non-uji lintas 47 tanggal aktif di sekolahnya (termasuk 2 peristiwa inRecent45Window: false)
  for (const roleUid of ['kepsekAruna', 'pengawasAruna']) {
    const res = await callApi(roleUid, { action: 'list', collection: 'pre02_daily_activity', npsn: 'aruna' })
    assert.equal(res.status, 200)
    const rows = (await res.json()).rows
    assert.equal(rows.length, 48)
    assert.equal(new Set(rows.map(r => r.data.date)).size, 47)
    assert.equal(rows.filter(r => r.data.inRecent45Window === false).length, 2)
    assert.equal(rows.some(r => r.data.isTestScope === true), false)
  }
  assert.equal((await callApi('kepsekAruna', {
    action: 'get',
    collection: 'pre02_daily_activity',
    id: `act-aruna-${oldestDateGuru2}-g2`,
  })).status, 200)

  // Isolasi isTestScope: true (tertutup bagi Guru, Kepala Sekolah, Pengawas; hanya terlihat oleh Super Admin)
  for (const uid of ['guruAruna', 'kepsekAruna', 'pengawasAruna']) {
    assert.equal((await callApi(uid, {
      action: 'get',
      collection: 'pre02_daily_activity',
      id: 'act-test-scope',
    })).status, 403)
  }
  const adminTestGet = await callApi('admin', { action: 'get', collection: 'pre02_daily_activity', id: 'act-test-scope' })
  assert.equal(adminTestGet.status, 200)
  assert.equal((await adminTestGet.json()).rows[0].data.isTestScope, true)
  const adminAll = await (await callApi('admin', { action: 'list', collection: 'pre02_daily_activity' })).json()
  assert.equal(adminAll.rows.length, 50)

  // Penolakan lintas sekolah (bayu -> 403 dan sebaliknya aruna -> 403 bagi guruBayu)
  for (const uid of ['guruAruna', 'kepsekAruna', 'pengawasAruna']) {
    assert.equal((await callApi(uid, { action: 'list', collection: 'pre02_daily_activity', npsn: 'bayu' })).status, 403)
    assert.equal((await callApi(uid, { action: 'get', collection: 'pre02_daily_activity', id: 'act-bayu-1' })).status, 403)
  }
  assert.equal((await callApi('guruBayu', { action: 'list', collection: 'pre02_daily_activity', npsn: 'aruna' })).status, 403)
  assert.equal((await callApi('guruBayu', { action: 'get', collection: 'pre02_daily_activity', id: guruHistoricalId })).status, 403)

  // Penolakan penulisan commit pada pre02_daily_activity untuk seluruh peran termasuk Super Admin (403)
  for (const uid of ['guruAruna', 'kepsekAruna', 'admin']) {
    const commitRes = await callApi(uid, {
      action: 'commit',
      changes: [{
        collection: 'pre02_daily_activity',
        id: 'act-tulis-ilegal',
        op: 'create',
        data: { npsn: 'aruna', date: latestDate, actorKey: 'guru_aruna_1', isTestScope: false },
      }],
    })
    assert.equal(commitRes.status, 403)
  }
})
