import assert from 'node:assert/strict'
import test from 'node:test'
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose'
import app from '../../../worker/index.ts'
import {
  canonicalDigest,
  reassembleStructuredRecord,
  sanitizeBusinessData,
  splitStructuredRecord,
} from '../../../scripts/rekonsiliasi/chunking.mjs'
import {
  executeDailyQuotaCycle,
  isDailyQuotaExhaustedError,
  nextFirestoreQuotaResetInfo,
} from '../../../scripts/rekonsiliasi/cloud-migrator.mjs'
import {
  runCloudR2ToFirestoreCycle,
} from '../../../scripts/rekonsiliasi/cloud-r2-to-firestore.mjs'
import { planRecords } from '../../../scripts/rekonsiliasi/plan.mjs'
import { rehearse, RehearsalDestination } from '../../../scripts/rekonsiliasi/rehearsal.mjs'

const identity = (id, extra = {}) => ({
  source: 'records', id, school: 'aruna', period: '2026', version: '1', ...extra,
})
const record = (id, data = {}, extra = {}) => ({ ...identity(id), data, ...extra })
const file = content => ({ name: 'lampiran', content: Buffer.from(content) })

test('simulasi lalu migrasi rekaan, pemulihan kosong, pembacaan ulang dan pengulangan', () => {
  const source = [
    record('murid', { nama: 'A', nis: '001', ayah: { nama: 'Ayah Aruna' }, ibu: { nama: 'Ibu Aruna' },
      wali: null, nilai: [0, '', false, { bidangBaru: ['nilai'] }] }, { files: [file('foto rekaan')] }),
    record('murid', { nama: 'A', nis: '001', status: 'pindah' }, { version: '2' }),
    record('peristiwa', { hari: 46, detail: true }, { refs: [identity('murid')] }),
    record('murid', { nama: 'A', nis: '001' }, { school: 'bayu' }),
  ]
  const target = new RehearsalDestination()
  const cloudOnly = record('cloud', { nilai: 'tambahan sah' })
  rehearse([cloudOnly], target, { apply: true })
  assert.deepEqual(rehearse(source, target), { source: 4, same: 0, create: 4, blocked: 0, written: 0 })
  assert.equal(target.readRecords().size, 1)
  assert.equal(rehearse(source, target, { apply: true }).written, 4)
  assert.deepEqual(rehearse(source, target, { apply: true }), {
    source: 4, same: 4, create: 0, blocked: 0, written: 0,
  })
  const restored = new RehearsalDestination()
  target.restoreTo(restored)
  assert.deepEqual(restored.readRecords(), target.readRecords())
  assert.deepEqual(rehearse([...source, cloudOnly], restored), {
    source: 5, same: 5, create: 0, blocked: 0, written: 0,
  })
  assert.throws(() => target.restoreTo(restored), /harus kosong/)
})

test('isi berubah dengan ID sama dan hubungan hilang menahan seluruh penerapan', () => {
  const target = new RehearsalDestination()
  rehearse([record('asal', { status: 'lama' })], target, { apply: true })
  const result = rehearse([
    record('asal', { status: 'baru' }),
    record('anak', {}, { refs: [identity('asal')] }),
    record('yatim', {}, { refs: [identity('tidak-ada')] }),
    record('sah'),
  ], target, { apply: true })
  assert.deepEqual(result, { source: 4, same: 0, create: 1, blocked: 3, written: 0 })
  assert.equal(target.readRecords().size, 1)
})

test('konflik lingkup, isi sumber hilang, dan bidang kredensial bersarang ditahan', () => {
  const source = [
    record('induk', {}, { school: 'bayu' }),
    record('lintas', {}, { refs: [identity('induk', { school: 'bayu' })] }),
    record('duplikat'),
    record('duplikat'),
    record('rahasia', { daftar: [{ refresh_token: 'nilai rekaan' }] }),
    record('tanpa-isi', {}, { files: [{ name: 'modul' }] }),
    record('hash-berbeda', {}, { files: [{ ...file('isi'), sha256: 'salah' }] }),
    record('angka-kabur', { number: Number.MAX_SAFE_INTEGER + 1 }),
  ]
  const result = planRecords(source)
  assert.deepEqual(result.counts, { source: 8, same: 0, create: 1, blocked: 7 })
  assert.equal(result.entries[0].record.identity.school, 'bayu')
})

test('gangguan setelah unggah tidak menerbitkan rujukan dan percobaan ulang memakai objek yang sama', () => {
  class InterruptedDestination extends RehearsalDestination {
    interrupt = true
    putObject(key, bytes) {
      super.putObject(key, bytes)
      if (this.interrupt) throw new Error('Putus rekaan.')
    }
  }
  const target = new InterruptedDestination()
  const rows = [record('modul', { status: 'arsip' }, { files: [file('isi versi lama')] })]
  assert.throws(() => rehearse(rows, target, { apply: true }), /Putus rekaan/)
  assert.equal(target.readRecords().size, 0)
  target.interrupt = false
  assert.equal(rehearse(rows, target, { apply: true }).written, 1)
  assert.equal(rehearse(rows, target, { apply: true }).written, 0)
})

test('pembacaan balik menolak berkas yang tidak cocok meski metadata tetap sama', () => {
  class CorruptReadDestination extends RehearsalDestination {
    corrupt = false
    readObject(key) {
      return this.corrupt ? Buffer.from('beda') : super.readObject(key)
    }
  }
  const target = new CorruptReadDestination()
  const rows = [record('modul', {}, { files: [file('data')] })]
  rehearse(rows, target, { apply: true })
  target.corrupt = true
  assert.throws(() => rehearse(rows, target), /Pembacaan balik isi berkas gagal/)
  assert.throws(() => target.restoreTo(new RehearsalDestination()), /Pembacaan balik isi berkas gagal/)
})

test('Hono menolak permintaan data tanpa sesi sebelum memanggil penyimpanan', async () => {
  const response = await app.request('/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ collection: 'students', id: 'murid' }),
  }, { VITE_FIREBASE_PROJECT_ID: 'demo-pre02', VITE_FIREBASE_DATABASE_ID: 'default' })
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store')
})

test('pemecahan dokumen besar, penyaringan rahasia, dan penyatuan ulang menjaga seluruh tipe nilai 100%', () => {
  const rawInput = {
    nama: 'A',
    nis: '00045',
    nisn: '0012345678',
    ayah: 'Tegar',
    ibu: 'Embun',
    wali: null,
    aktif: false,
    saldo: 0,
    kosong: '',
    wadahKosong: {},
    larikKosong: [],
    passwordHash: 'rahasia-lama',
    nested: { authEmail: 'akun@lama.invalid', geminiApiKey: 'kunci-lama', tetap: 'aman' },
    items: Array.from({ length: 120 }, (_, i) => ({ idx: i, text: 'x'.repeat(250) })),
  }
  const { cleaned, strippedCount, strippedFieldTypes } = sanitizeBusinessData(rawInput)
  assert.equal(strippedCount, 3)
  assert.deepEqual(strippedFieldTypes, ['authemail', 'geminiapikey', 'passwordhash'])
  assert.equal(Object.hasOwn(cleaned, 'passwordHash'), false)
  assert.equal(cleaned.nested.tetap, 'aman')

  const split = splitStructuredRecord(
    'src_kelas_admin_sections_besar',
    { sourceGroup: 'kelas_admin_sections', npsn: '20311111', isTestScope: false },
    cleaned,
    { maxInlineBytes: 4000, chunkSliceChars: 3500 },
  )
  assert.equal(split.header.data.chunked, true)
  assert.ok(split.chunks.length >= 8)
  const shuffled = [...split.chunks].reverse()
  const rebuilt = reassembleStructuredRecord(split.header.data, shuffled)
  assert.deepEqual(rebuilt, cleaned)
  assert.equal(canonicalDigest(rebuilt), split.header.data.payloadSha256)

  const corrupted = shuffled.map((c, idx) => idx === 0
    ? { ...c, data: { ...c.data, sliceJson: c.data.sliceJson + ' ' } }
    : c)
  assert.throws(() => reassembleStructuredRecord(split.header.data, corrupted), /integritas/)
})

test('Hono menerapkan pembatasan sekolah, peran, lingkup uji, dan baca-saja pada seluruh koleksi riwayat PRE-02', async t => {
  const project = 'demo-pre02-hono'
  const root = `projects/${project}/databases/default/documents`
  const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true })
  const jwk = await exportJWK(publicKey)
  const env = {
    VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: 'default',
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      client_email: 'rekaan@example.test',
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
  }).setProtectedHeader({ alg: 'RS256', kid: 'rekaan' }).sign(privateKey)

  const encodeVal = v => {
    if (v === null) return { nullValue: null }
    if (typeof v === 'boolean') return { booleanValue: v }
    if (typeof v === 'number') return { integerValue: String(v) }
    if (typeof v === 'string') return { stringValue: v }
    if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeVal) } }
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeVal(x)])) } }
  }
  const makeDoc = (col, id, data) => ({
    name: `${root}/${col}/${id}`,
    updateTime: '2026-01-01T00:00:00Z',
    fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encodeVal(v)])),
  })

  const profiles = {
    admin: { approvalStatus: 'approved', role: 'Super Admin', npsn: '' },
    kepsekAruna: { approvalStatus: 'approved', role: 'Kepala Sekolah', npsn: 'aruna' },
    guruAruna: { approvalStatus: 'approved', role: 'Guru Kelas', npsn: 'aruna', legacyUsername: 'guru_aruna_1' },
    pengawasAruna: { approvalStatus: 'approved', role: 'Pengawas', npsn: 'aruna', binaanNpsn: ['aruna'] },
  }

  const store = {
    pre02_manifests: [makeDoc('pre02_manifests', 'pre02_ledger_summary', { total: 100 })],
    pre02_review_queue: [
      makeDoc('pre02_review_queue', 'rev-aruna', { npsn: 'aruna', track: 'B', statusIsi: 'hilang_di_sumber_asal', isTestScope: false }),
      makeDoc('pre02_review_queue', 'rev-bayu', { npsn: 'bayu', track: 'A', isTestScope: false }),
    ],
    pre02_daily_activity: [
      makeDoc('pre02_daily_activity', 'act-1', { npsn: 'aruna', actorKey: 'guru_aruna_1', date: '2025-01-10', isTestScope: false }),
      makeDoc('pre02_daily_activity', 'act-2', { npsn: 'aruna', actorKey: 'guru_aruna_2', date: '2025-01-10', isTestScope: false }),
      makeDoc('pre02_daily_activity', 'act-test', { npsn: 'aruna', actorKey: 'guru_aruna_1', date: '2025-01-10', isTestScope: true }),
    ],
    pre02_student_placements: [
      makeDoc('pre02_student_placements', 'plc-ok', { npsn: 'aruna', rawNama: 'Bintang', needsReview: false, isTestScope: false }),
      makeDoc('pre02_student_placements', 'plc-rev', { npsn: 'aruna', rawNama: 'A', needsReview: true, isTestScope: false }),
    ],
    pre02_source_records: [
      makeDoc('pre02_source_records', 'src-att', { npsn: 'aruna', sourceGroup: 'attendance_history', isTestScope: false }),
      makeDoc('pre02_source_records', 'src-auth', { npsn: 'aruna', sourceGroup: 'auth_profiles', isTestScope: false }),
      makeDoc('pre02_source_records', 'src-prin', { npsn: 'aruna', sourceGroup: 'principal_records', isTestScope: false }),
    ],
  }

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const addr = new URL(url)
    if (addr.origin === 'https://www.googleapis.com') {
      return Response.json({ keys: [{ ...jwk, kid: 'rekaan', alg: 'RS256', use: 'sig' }] })
    }
    if (addr.href === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'tok', expires_in: 900 })
    }
    const path = addr.pathname.replace(`/v1/${root}`, '')
    if (path.startsWith('/users/')) {
      const uid = path.slice('/users/'.length)
      return profiles[uid] ? Response.json(makeDoc('users', uid, profiles[uid])) : new Response(null, { status: 404 })
    }
    if (path === '/system_config/bootstrap') return new Response(null, { status: 404 })
    if (path === ':runQuery') {
      const { structuredQuery } = JSON.parse(options.body)
      const col = structuredQuery.from[0].collectionId
      return Response.json((store[col] ?? []).map(document => ({ document })))
    }
    const [, col, id] = path.split('/')
    const found = (store[col] ?? []).find(d => d.name.endsWith('/' + id))
    return found ? Response.json(found) : new Response(null, { status: 404 })
  })

  const callApi = async (uid, body) => app.request('https://edumuria.test/api/data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await makeToken(uid) },
    body: JSON.stringify(body),
  }, env)

  // Manifests: Super Admin only
  assert.equal((await callApi('kepsekAruna', { action: 'list', collection: 'pre02_manifests' })).status, 403)
  assert.equal((await callApi('admin', { action: 'list', collection: 'pre02_manifests' })).status, 200)

  // Review queue: Kepala Sekolah sees own school only; Guru & cross-school denied
  assert.equal((await callApi('guruAruna', { action: 'list', collection: 'pre02_review_queue', npsn: 'aruna' })).status, 403)
  assert.equal((await callApi('kepsekAruna', { action: 'get', collection: 'pre02_review_queue', id: 'rev-bayu' })).status, 403)
  const kepsekRev = await (await callApi('kepsekAruna', { action: 'list', collection: 'pre02_review_queue', npsn: 'aruna' })).json()
  assert.deepEqual(kepsekRev.rows.map(r => r.id), ['rev-aruna'])

  // Daily activity: Guru sees only own legacyUsername/uid and non-test; Kepala Sekolah sees all non-test school events; Admin sees test too
  const guruAct = await (await callApi('guruAruna', { action: 'list', collection: 'pre02_daily_activity', npsn: 'aruna' })).json()
  assert.deepEqual(guruAct.rows.map(r => r.id), ['act-1'])
  const kepsekAct = await (await callApi('kepsekAruna', { action: 'list', collection: 'pre02_daily_activity', npsn: 'aruna' })).json()
  assert.deepEqual(kepsekAct.rows.map(r => r.id), ['act-1', 'act-2'])
  const adminAct = await (await callApi('admin', { action: 'list', collection: 'pre02_daily_activity' })).json()
  assert.deepEqual(adminAct.rows.map(r => r.id), ['act-1', 'act-2', 'act-test'])

  // Student placements: Guru only sees verified placements; Kepala Sekolah also sees needsReview placements
  const guruPlc = await (await callApi('guruAruna', { action: 'list', collection: 'pre02_student_placements', npsn: 'aruna' })).json()
  assert.deepEqual(guruPlc.rows.map(r => r.id), ['plc-ok'])
  const kepsekPlc = await (await callApi('kepsekAruna', { action: 'list', collection: 'pre02_student_placements', npsn: 'aruna' })).json()
  assert.deepEqual(kepsekPlc.rows.map(r => r.id), ['plc-ok', 'plc-rev'])

  // Source records: auth_profiles hidden from non-admin; principal_records hidden from guru; attendance_history hidden from none of school staff, class_rosters hidden from pengawas
  const guruSrc = await (await callApi('guruAruna', { action: 'list', collection: 'pre02_source_records', npsn: 'aruna' })).json()
  assert.deepEqual(guruSrc.rows.map(r => r.id), ['src-att'])
  assert.equal((await callApi('pengawasAruna', { action: 'list', collection: 'pre02_source_records', npsn: 'aruna', sourceGroup: 'class_rosters' })).status, 403)

  // Client writes to pre02_* strictly forbidden even for Super Admin
  const writeAttempt = await callApi('admin', {
    action: 'commit',
    changes: [{ collection: 'pre02_manifests', id: 'x', op: 'create', data: { total: 1 } }],
  })
  assert.equal(writeAttempt.status, 403)
})

test('siklus migrasi harian mematuhi batas kuota harian, berhenti aman saat HTTP 429, dan melanjutkan dari checkpoint sampai tuntas', async () => {
  const batches = Array.from({ length: 6 }, (_, i) => ({
    col: 'pre02_source_records',
    batchKey: `batch-${i}`,
    docCount: 350,
  }))
  const completed = new Set()
  const persisted = []
  const save = () => persisted.push([...completed])

  // Hari 1: batas kuota anggaran harian 700 dokumen (2 batch)
  const day1 = await executeDailyQuotaCycle({
    batches,
    completedBatchHashes: completed,
    dailyWriteLimit: 700,
    writeBatchFn: async () => {},
    onCheckpointSave: save,
  })
  assert.equal(day1.writtenBatchesToday, 2)
  assert.equal(day1.writtenDocsToday, 700)
  assert.equal(day1.remainingBatches, 4)
  assert.equal(day1.stopReason, 'daily_write_budget_reached')

  // Hari 2: pengguna aplikasi memakai sebagian kuota sehingga batch ke-4 memicu HTTP 429 Free daily write units
  let attemptsDay2 = 0
  const day2 = await executeDailyQuotaCycle({
    batches,
    completedBatchHashes: completed,
    dailyWriteLimit: 1050,
    writeBatchFn: async () => {
      attemptsDay2++
      if (attemptsDay2 === 2) {
        throw new Error('batchWrite HTTP 429 RESOURCE_EXHAUSTED: Free daily write units per project')
      }
    },
    onCheckpointSave: save,
  })
  assert.equal(isDailyQuotaExhaustedError(new Error('HTTP 429 RESOURCE_EXHAUSTED: Quota limit exceeded')), true)
  assert.equal(day2.skippedCheckpointedDocs, 700)
  assert.equal(day2.writtenBatchesToday, 1)
  assert.equal(day2.writtenDocsToday, 350)
  assert.equal(day2.remainingBatches, 3)
  assert.equal(day2.stopReason, 'firestore_daily_quota_429_paused')

  // Hari 3: selesaikan 3 batch tersisa
  const day3 = await executeDailyQuotaCycle({
    batches,
    completedBatchHashes: completed,
    dailyWriteLimit: 1400,
    writeBatchFn: async () => {},
    onCheckpointSave: save,
  })
  assert.equal(day3.writtenBatchesToday, 3)
  assert.equal(day3.writtenDocsToday, 1050)
  assert.equal(day3.remainingBatches, 0)
  assert.equal(day3.stopReason, 'all_batches_completed')

  // Hari 4 (idempoten): nol penulisan tersisa
  const day4 = await executeDailyQuotaCycle({
    batches,
    completedBatchHashes: completed,
    dailyWriteLimit: 1400,
    writeBatchFn: async () => {
      throw new Error('Tidak boleh menulis ulang batch yang sudah selesai')
    },
    onCheckpointSave: save,
  })
  assert.equal(day4.writtenDocsToday, 0)
  assert.equal(day4.skippedCheckpointedDocs, 2100)
  assert.equal(day4.remainingBatches, 0)
  assert.equal(persisted.at(-1).length, 6)

  const reset = nextFirestoreQuotaResetInfo(new Date('2026-12-27T11:05:00Z'))
  assert.equal(reset.nextResetUtc, '2026-12-28T08:00:00.000Z')
  assert.equal(reset.nextResetWib, '2026-12-28 15:00:00 WIB')
})

test('pekerja cloud-ke-cloud mengumpankan paket R2 ke Firestore secara harian tanpa berkas lokal dan memverifikasi baca balik 100%', async () => {
  const { gzipSync, gunzipSync } = await import('node:zlib')
  const r2Objects = new Map()
  const mockR2 = {
    async getBytes(key) {
      if (!r2Objects.has(key)) throw new Error('Objek R2 tidak ada: ' + key)
      return Buffer.from(r2Objects.get(key))
    },
    async putBytes(key, buf) {
      r2Objects.set(key, Buffer.from(buf))
    },
    async getJson(key) {
      return JSON.parse((await this.getBytes(key)).toString('utf8'))
    },
    async getGzipJson(key) {
      return JSON.parse(gunzipSync(await this.getBytes(key)).toString('utf8'))
    },
    async putJson(key, obj) {
      await this.putBytes(key, Buffer.from(JSON.stringify(obj)))
    },
  }

  // Siapkan 2 batch rekaan di R2 tanpa berkas lokal sama sekali
  const doc1 = { id: 'm1', data: { total: 2, schemaVersion: 'pre02-v1' } }
  const doc2 = { id: 'm2', data: { total: 2, schemaVersion: 'pre02-v1' } }
  const d1 = canonicalDigest(doc1.data)
  const d2 = canonicalDigest(doc2.data)
  const emptyCols = Object.fromEntries([
    'pre02_source_records', 'pre02_source_chunks', 'pre02_student_placements',
    'pre02_daily_activity', 'pre02_deletion_history', 'pre02_review_queue',
  ].map(c => [c, 0]))

  await mockR2.putBytes('pre02_staging/v1/packs/pack-00.json.gz', gzipSync(Buffer.from(JSON.stringify({
    packIndex: 0,
    packId: 'pack-00',
    batches: [
      { col: 'pre02_manifests', batchKey: 'bk-1', docCount: 1, bytes: 100, docs: [{ ...doc1, digest: d1 }] },
      { col: 'pre02_manifests', batchKey: 'bk-2', docCount: 1, bytes: 100, docs: [{ ...doc2, digest: d2 }] },
    ],
  }))))
  await mockR2.putBytes('pre02_staging/v1/digests.json.gz', gzipSync(Buffer.from(JSON.stringify({
    totalDocs: 2,
    entries: [['pre02_manifests', 'm1', d1], ['pre02_manifests', 'm2', d2]],
  }))))
  await mockR2.putJson('pre02_staging/v1/manifest.json', {
    totalTargetDocs: 2,
    totalBatches: 2,
    collectionTotals: { ...emptyCols, pre02_manifests: 2 },
    digestsIndex: { r2Key: 'pre02_staging/v1/digests.json.gz' },
    batches: [
      { col: 'pre02_manifests', packId: 'pack-00', r2Key: 'pre02_staging/v1/packs/pack-00.json.gz', batchKey: 'bk-1', docCount: 1, bytes: 100 },
      { col: 'pre02_manifests', packId: 'pack-00', r2Key: 'pre02_staging/v1/packs/pack-00.json.gz', batchKey: 'bk-2', docCount: 1, bytes: 100 },
    ],
    backupManifest: {
      totalOperationalDocs: 0,
      collectionCounts: Object.fromEntries([
        'academic_curriculum_versions', 'academic_reference_versions', 'admin_messages', 'announcements',
        'class_books', 'class_schedules', 'institution_notulen', 'institutions', 'kaldik_events',
        'principal_records', 'school_assets', 'school_cocurricular_plans', 'students',
        'supervision_assessments', 'supervision_programs', 'system_config', 'transfer_requests', 'users',
      ].map(c => [c, 0])),
      collectionDigests: Object.fromEntries([
        'academic_curriculum_versions', 'academic_reference_versions', 'admin_messages', 'announcements',
        'class_books', 'class_schedules', 'institution_notulen', 'institutions', 'kaldik_events',
        'principal_records', 'school_assets', 'school_cocurricular_plans', 'students',
        'supervision_assessments', 'supervision_programs', 'system_config', 'transfer_requests', 'users',
      ].map(c => [c, canonicalDigest([])])),
    },
    ledger: { schemaVersion: 'pre02-v1' },
  })
  await mockR2.putJson('pre02_staging/v1/write-checkpoint.json', { completedBatchHashes: [] })
  await mockR2.putJson('pre02_staging/v1/verify-checkpoint.json', {
    collections: Object.fromEntries([
      ...Object.keys(emptyCols), 'pre02_manifests',
    ].map(c => [c, { completed: emptyCols[c] === 0, nextPageToken: '', verifiedIds: [] }])),
    operationalVerified: false,
    operationalSummary: null,
    history: [],
  })
  await mockR2.putJson('pre02_staging/v1/status.json', { fullyCompleted: false })

  const fsDocs = new Map()
  const mockFs = {
    docName: (col, id) => `projects/demo/databases/default/documents/${col}/${id}`,
    async batchWrite(writes) {
      for (const w of writes) {
        const id = w.update.name.split('/').at(-1)
        const col = w.update.name.split('/').at(-2)
        if (!fsDocs.has(col)) fsDocs.set(col, new Map())
        fsDocs.get(col).set(id, id === 'm1' ? doc1.data : doc2.data)
      }
      return { ok: writes.length }
    },
    async streamCollectionPages(col, _pageSize, onPage) {
      const colMap = fsDocs.get(col) ?? new Map()
      const rows = [...colMap.entries()].map(([id, data]) => ({ id, updateTime: '1', data }))
      await onPage(rows, '')
      return { completed: true, nextPageToken: '' }
    },
  }

  // Siklus 1: anggaran harian hanya 1 dokumen
  const day1 = await runCloudR2ToFirestoreCycle({ r2Store: mockR2, fsClient: mockFs, dailyWriteLimit: 1, dailyReadLimit: 50 })
  assert.equal(day1.status.totalWrittenDocs, 1)
  assert.equal(day1.status.fullyCompleted, false)

  // Siklus 2: selesaikan batch ke-2 + baca balik penuh + pemeriksaan operasional -> fullyCompleted = true
  const day2 = await runCloudR2ToFirestoreCycle({ r2Store: mockR2, fsClient: mockFs, dailyWriteLimit: 5, dailyReadLimit: 50 })
  assert.equal(day2.status.totalWrittenDocs, 2)
  assert.equal(day2.status.totalVerifiedDocs, 2)
  assert.equal(day2.status.operationalVerified, true)
  assert.equal(day2.status.fullyCompleted, true)

  // Siklus 3: otomatis menjadi no-op dalam 1 panggilan baca status
  const day3 = await runCloudR2ToFirestoreCycle({ r2Store: mockR2, fsClient: mockFs, dailyWriteLimit: 5, dailyReadLimit: 50 })
  assert.equal(day3.mode, 'noop_already_completed')
})
