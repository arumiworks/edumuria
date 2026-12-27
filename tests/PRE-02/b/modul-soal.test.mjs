import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from 'jose'
import {
  DEFAULT_MAX_INLINE_BYTES,
  reassembleStructuredRecord,
  splitStructuredRecord,
} from '../../../scripts/rekonsiliasi/chunking.mjs'
import { planRecords } from '../../../scripts/rekonsiliasi/plan.mjs'
import app from '../../../worker/index.ts'
import { inspectBackup, inspectPayload } from './audit-local.mjs'

const period = '2026/2027'
const school = 'aruna'
const moduleText = JSON.stringify({
  v: 1,
  kind: 'rpm',
  record: { id: 'modul-1', institutionId: school, academicYear: period, content: '<p>Air</p>' },
  viewHtml: '',
})
const bytes = gzipSync(Buffer.from(moduleText))
const moduleMetadata = {
  kind: 'rpm', itemId: 'modul-1', academicYear: period, institutionId: school,
  encoding: 'gzip-base64', size: 134, hash: '5f9072fc:3q',
}
const moduleId = { source: 'modul_konten', id: 'modul-1', school, period, version: '1' }
const oldModule = { ...moduleId, data: { active: false, title: 'IPA' }, files: [{ name: 'isi', content: bytes }] }

test('S20 accepts the exact inline payload and distinguishes unreadable input from a different revision', () => {
  const embedded = Buffer.from(bytes.toString('base64'), 'base64')
  assert.equal(inspectPayload(embedded, moduleMetadata).state, 'verified')
  const truncated = inspectPayload(embedded.subarray(0, 12), moduleMetadata)
  assert.deepEqual(truncated, { state: 'unreadable' })
  const edited = gzipSync(Buffer.from(moduleText.replace('Air', 'Ari')))
  assert.equal(inspectPayload(edited, moduleMetadata).state, 'different')
  const wrongSchool = inspectPayload(embedded, { ...moduleMetadata, institutionId: 'bayu' })
  assert.equal(wrongSchool.state, 'different')
  assert.equal(wrongSchool.scopeConflict, true)
  const mockupBody = readFileSync(new URL('./mockup-rpm.md', import.meta.url), 'utf8')
  assert.match(mockupBody, /^# MOCKUP/)
  const mockup = JSON.parse(moduleText)
  mockup.record = { ...mockup.record, id: 'mockup-aruna-ipa-siklus-air', content: mockupBody }
  const mockupPayload = gzipSync(Buffer.from(JSON.stringify(mockup)))
  assert.equal(inspectPayload(mockupPayload, moduleMetadata).sameId, false)
})

test('S20 checks only the original object path in an authorized backup and reports counts', (context) => {
  const root = mkdtempSync(join(tmpdir(), 'pre02-b-'))
  context.after(() => rmSync(root, { recursive: true, force: true }))
  const prefix = 'modul_konten/aruna/2026-2027/guru-aruna'
  const backing = join(root, prefix)
  mkdirSync(backing, { recursive: true })
  const target = { ...moduleMetadata, storagePath: prefix + '/modul-1.bin', encoding: 'gzip' }
  const replacement = gzipSync(Buffer.from(moduleText.replace('Air', 'Ari')))
  writeFileSync(join(backing, 'modul-1.bin'), replacement)
  writeFileSync(join(backing, 'modul-1-cadangan.bin'), bytes)
  assert.deepEqual(inspectBackup(root, [target]), {
    checked: 1, absent: 0, verified: 0, different: 1, unreadable: 0,
  })
  writeFileSync(join(backing, 'modul-1.bin'), bytes)
  assert.deepEqual(inspectBackup(root, [target]), {
    checked: 1, absent: 0, verified: 1, different: 0, unreadable: 0,
  })
})

test('S20 does not fill an index reference with the same ID from Bayu or a different year', () => {
  const otherSchool = { ...oldModule, school: 'bayu' }
  const otherYear = { ...oldModule, period: '2025/2026' }
  const index = {
    source: 'kelas_admin_index', id: 'indeks-rpm', school, period, version: '1',
    data: { kind: 'rpm' }, refs: [moduleId],
  }
  const result = planRecords([index, otherSchool, otherYear])
  assert.deepEqual(result.counts, { source: 3, same: 0, create: 2, blocked: 1 })
  assert.deepEqual(result.entries.map(({ record }) => record.identity.source), ['modul_konten', 'modul_konten'])
})

test('S12 keeps approval on the approved revision while planning a newer module independently', () => {
  const editedModule = { ...oldModule, version: '2', data: { active: true, title: 'IPA edisi 2' } }
  const approval = {
    source: 'pengesahan_dokumen', id: 'tanda-1', school, period, version: '1',
    data: { status: 'disahkan', versi: 1, pengajuanIdDisahkan: 'ajukan-1' },
    refs: [moduleId],
  }
  const result = planRecords([approval, oldModule, editedModule])
  const approvalRecord = result.entries.find(({ record }) => record.identity.source === approval.source)
  const revision = result.entries.find(({ record }) => record.identity.source === moduleId.source
    && record.identity.version === '1')
  assert.equal(result.counts.create, 3)
  assert.deepEqual(approvalRecord.record.refs, [revision.key])
  assert.equal(planRecords([approval, editedModule]).counts.blocked, 1)
})

test('S37 preserves deletion history and blocks a reference if only its tombstone is available', () => {
  const tombstone = {
    source: 'riwayatModulTerhapus', id: 'modul-1', school, period, version: 'hapus-1',
    data: { active: false, deletedAt: '2026-07-21T00:00:00.000Z', deletedBy: 'guru-aruna' },
  }
  const index = {
    source: 'kelas_admin_index', id: 'indeks-rpm', school, period, version: '1',
    data: { kind: 'rpm' }, refs: [moduleId],
  }
  const result = planRecords([tombstone, index])
  assert.deepEqual(result.counts, { source: 2, same: 0, create: 1, blocked: 1 })
  assert.deepEqual(result.entries[0].record.data, tombstone.data)
  assert.equal(result.entries[0].record.identity.source, tombstone.source)
})

test('S28 keeps the stored question and journal while blocking a conflicting replacement without answers', () => {
  const questionId = { source: 'question_bank', id: 'soal-1', school, period, version: '1' }
  const question = { ...questionId, data: { active: true, title: 'Siklus air' } }
  const journal = {
    source: 'jurnal_pelaksanaan', id: 'ujian-1', school, period, version: '1',
    refs: [questionId], data: { started: true, answers: [] },
  }
  const initial = planRecords([question, journal]).entries
  assert.equal(initial.length, 2)
  const current = new Map(initial.map(({ key, record }) => [key, record]))
  const replacement = { ...questionId, data: { active: false, title: 'Siklus air' } }
  const result = planRecords([replacement, journal], current)
  assert.deepEqual(result.counts, { source: 2, same: 0, create: 0, blocked: 2 })
  assert.equal(current.get(initial.find(({ record }) => record.identity.source === 'question_bank').key).data.active, true)
  assert.equal(current.size, 2)
})

test('PRE-02-B splits and reassembles oversized kelas_admin_index shards via pre02_source_chunks', () => {
  const docId = 'kelas_admin_index__aruna_2026_4a_rpm_01'
  const items = Array.from({ length: 750 }, (_, index) => ({
    id: `rpm-item-${String(index + 1).padStart(4, '0')}`,
    title: `Rencana Pembelajaran Mendalam Bab ${index + 1} Siklus Air dan Ekosistem`,
    summary: 'Ringkasan kegiatan pengamatan, percobaan, diskusi kelompok, dan refleksi kelas.',
    teacherName: 'Guru Sintetis Aruna',
    updatedAt: '2026-08-15T07:30:00.000Z',
    status: 'published',
  }))
  const largeShard = {
    _id: 'aruna_2026_4a_rpm_01',
    key: 'rpm_01',
    kind: 'rpm',
    parentDocumentId: 'kelas-aruna-4a',
    institutionId: school,
    academicYear: period,
    count: items.length,
    items,
  }
  const metadata = {
    sourceGroup: 'kelas_admin_index',
    npsn: school,
    institutionId: school,
    academicYear: period,
    isTestScope: false,
  }

  const { header, chunks } = splitStructuredRecord(docId, metadata, largeShard)
  assert.equal(header.id, docId)
  assert.equal(header.data.chunked, true)
  assert.ok(header.data.payloadBytes > DEFAULT_MAX_INLINE_BYTES)
  assert.ok(chunks.length >= 2)
  assert.equal(header.data.chunkCount, chunks.length)
  assert.equal(Object.hasOwn(header.data, 'rawData'), false)
  for (const [partIndex, chunk] of chunks.entries()) {
    assert.equal(chunk.data.parentId, docId)
    assert.equal(chunk.data.partIndex, partIndex)
    assert.equal(chunk.data.partCount, chunks.length)
    assert.equal(chunk.data.sourceGroup, 'kelas_admin_index')
    assert.equal(chunk.data.npsn, school)
  }

  const restored = reassembleStructuredRecord(header.data, [...chunks].reverse())
  assert.deepEqual(restored, largeShard)

  assert.throws(
    () => reassembleStructuredRecord(header.data, chunks.slice(0, -1)),
    /Jumlah pecahan tidak cocok/,
  )
  const tampered = chunks.map((chunk, index) => (index === 0
    ? { ...chunk, data: { ...chunk.data, sliceJson: chunk.data.sliceJson.replace('rpm', 'soal') } }
    : chunk))
  assert.throws(
    () => reassembleStructuredRecord(header.data, tampered),
    /Pemeriksaan integritas pecahan dokumen gagal/,
  )
})

test('PRE-02-B preserves hilang_di_sumber_asal metadata without fabricating or substituting mockup content', (context) => {
  const emptyRoot = mkdtempSync(join(tmpdir(), 'pre02-b-missing-'))
  context.after(() => rmSync(emptyRoot, { recursive: true, force: true }))
  const missingMeta = {
    ...moduleMetadata,
    itemId: 'rpm-hilang-1',
    storagePath: 'modul_konten/aruna/2026-2027/guru-aruna/rpm-hilang-1.bin',
    encoding: 'gzip',
  }
  assert.deepEqual(inspectBackup(emptyRoot, [missingMeta]), {
    checked: 1, absent: 1, verified: 0, different: 0, unreadable: 0,
  })

  const mockupBody = readFileSync(new URL('./mockup-rpm.md', import.meta.url), 'utf8')
  const mockupEnvelope = gzipSync(Buffer.from(JSON.stringify({
    v: 1,
    kind: 'rpm',
    record: { id: 'mockup-aruna-ipa-siklus-air', institutionId: school, academicYear: period, content: mockupBody },
    viewHtml: '',
  })))
  const mockupCheck = inspectPayload(mockupEnvelope, missingMeta)
  assert.equal(mockupCheck.sameId, false)
  assert.equal(mockupCheck.state, 'different')

  const sourcePayload = {
    _id: 'modul-hilang-1',
    itemId: missingMeta.itemId,
    kind: 'rpm',
    institutionId: school,
    academicYear: period,
    storagePath: missingMeta.storagePath,
    encoding: missingMeta.encoding,
    size: missingMeta.size,
    hash: missingMeta.hash,
    contentStatus: 'hilang_di_sumber_asal',
    statusIsi: 'hilang_di_sumber_asal',
    contentAvailable: false,
  }
  const { header, chunks } = splitStructuredRecord(
    'modul_konten__modul-hilang-1',
    {
      sourceGroup: 'modul_konten',
      npsn: school,
      institutionId: school,
      academicYear: period,
      isTestScope: false,
      contentStatus: 'hilang_di_sumber_asal',
      statusIsi: 'hilang_di_sumber_asal',
      contentAvailable: false,
    },
    sourcePayload,
  )
  assert.equal(header.data.chunked, false)
  assert.equal(chunks.length, 0)
  assert.equal(header.data.contentStatus, 'hilang_di_sumber_asal')
  assert.equal(header.data.statusIsi, 'hilang_di_sumber_asal')
  assert.equal(header.data.contentAvailable, false)

  const roundtrip = reassembleStructuredRecord(header.data)
  assert.deepEqual(roundtrip, sourcePayload)
  assert.equal(roundtrip.data, undefined)
  assert.equal(roundtrip.content, undefined)
  assert.equal(roundtrip.viewHtml, undefined)

  const planned = planRecords([{
    source: 'modul_konten',
    id: 'rpm-hilang-1',
    school,
    period,
    version: '1',
    data: sourcePayload,
    files: [],
  }])
  assert.deepEqual(planned.counts, { source: 1, same: 0, create: 1, blocked: 0 })
  assert.deepEqual(planned.entries[0].record.files, [])
})

function encodeFirestoreValue(value) {
  if (value === null) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeFirestoreValue) } }
  if (value && typeof value === 'object') {
    return {
      mapValue: {
        fields: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encodeFirestoreValue(v)])),
      },
    }
  }
  throw new TypeError('Unsupported synthetic Firestore value')
}

function encodeFirestoreDoc(projectId, databaseId, collection, id, data) {
  return {
    name: `projects/${projectId}/databases/${databaseId}/documents/${collection}/${id}`,
    updateTime: '2026-12-26T00:00:00.000Z',
    fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encodeFirestoreValue(v)])),
  }
}

test('PRE-02-B enforces Hono /api/data read-only authorization on pre02_deletion_history and pre02_review_queue', async (context) => {
  const projectId = 'edumuria-pre02b-test'
  const databaseId = 'default'
  const kid = 'pre02-b-synth-kid'
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true })
  const publicJwk = await exportJWK(publicKey)
  const servicePem = await exportPKCS8(privateKey)

  const store = new Map([
    ['system_config', new Map([
      ['bootstrap', { superAdminUid: 'uid-super-admin' }],
    ])],
    ['users', new Map([
      ['uid-kepsek-aruna', { role: 'Kepala Sekolah', approvalStatus: 'approved', npsn: 'aruna', legacyUsername: 'kepsek.aruna' }],
      ['uid-kepsek-bayu', { role: 'Kepala Sekolah', approvalStatus: 'approved', npsn: 'bayu', legacyUsername: 'kepsek.bayu' }],
      ['uid-guru-aruna-1', { role: 'Guru Kelas', approvalStatus: 'approved', npsn: 'aruna', legacyUsername: 'guru.aruna.1' }],
      ['uid-guru-aruna-2', { role: 'Guru Kelas', approvalStatus: 'approved', npsn: 'aruna', legacyUsername: 'guru.aruna.2' }],
      ['uid-pengawas', { role: 'Pengawas', approvalStatus: 'approved', npsn: 'aruna', binaanNpsn: ['aruna', 'bayu'] }],
      ['uid-super-admin', { role: 'Super Admin', approvalStatus: 'approved', npsn: '' }],
    ])],
    ['pre02_deletion_history', new Map([
      ['del-aruna-g1-legacy', {
        npsn: 'aruna', sourceGroup: 'riwayatModulTerhapus', kind: 'rpm', itemId: 'modul-hapus-1',
        deletedBy: 'guru.aruna.1', deletedAt: '2026-08-01T00:00:00.000Z', deleted: true, reactivateAllowed: false,
      }],
      ['del-aruna-g1-uid', {
        npsn: 'aruna', sourceGroup: 'riwayatSoalTerhapus', kind: 'soal', itemId: 'soal-hapus-1',
        deletedBy: 'uid-guru-aruna-1', deletedAt: '2026-08-02T00:00:00.000Z', deleted: true, reactivateAllowed: false,
      }],
      ['del-aruna-g2', {
        npsn: 'aruna', sourceGroup: 'riwayatModulTerhapus', kind: 'rpm', itemId: 'modul-hapus-2',
        deletedBy: 'guru.aruna.2', deletedAt: '2026-08-03T00:00:00.000Z', deleted: true, reactivateAllowed: false,
      }],
      ['del-bayu-g1', {
        npsn: 'bayu', sourceGroup: 'riwayatModulTerhapus', kind: 'rpm', itemId: 'modul-hapus-bayu',
        deletedBy: 'guru.aruna.1', deletedAt: '2026-08-04T00:00:00.000Z', deleted: true, reactivateAllowed: false,
      }],
    ])],
    ['pre02_review_queue', new Map([
      ['rev-aruna-hilang', {
        npsn: 'aruna', sourceGroup: 'modul_konten', reason: 'hilang_di_sumber_asal',
        contentStatus: 'hilang_di_sumber_asal', statusIsi: 'hilang_di_sumber_asal', contentAvailable: false,
        itemId: 'rpm-hilang-1',
      }],
      ['rev-aruna-selisih', {
        npsn: 'aruna', sourceGroup: 'modul_konten', reason: 'rpm_selisih_versi_atau_hash', itemId: 'rpm-selisih-1',
      }],
      ['rev-aruna-indeks', {
        npsn: 'aruna', sourceGroup: 'kelas_admin_index', reason: 'indeks_tanpa_metadata', itemId: 'idx-selisih-1',
      }],
      ['rev-bayu-selisih', {
        npsn: 'bayu', sourceGroup: 'modul_konten', reason: 'rpm_selisih_versi_atau_hash', itemId: 'rpm-bayu-1',
      }],
    ])],
  ])

  let commitCount = 0
  const originalFetch = globalThis.fetch
  context.after(() => { globalThis.fetch = originalFetch })
  const docsBase = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents`

  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (url === 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com') {
      return Response.json({ keys: [{ ...publicJwk, kid, alg: 'RS256', use: 'sig' }] })
    }
    if (url === 'https://oauth2.googleapis.com/token') {
      return Response.json({ access_token: 'synth-firestore-token', expires_in: 3600 })
    }
    if (url === `${docsBase}:runQuery`) {
      const { structuredQuery } = JSON.parse(String(init.body))
      const collection = structuredQuery.from[0].collectionId
      const rawWhere = structuredQuery.where
      const filters = !rawWhere
        ? []
        : rawWhere.fieldFilter
          ? [rawWhere.fieldFilter]
          : (rawWhere.compositeFilter?.filters ?? []).map((entry) => entry.fieldFilter)
      const entries = [...(store.get(collection)?.entries() ?? [])].filter(([, data]) =>
        filters.every((filter) => {
          const expected = 'stringValue' in filter.value ? filter.value.stringValue : filter.value.booleanValue
          return data[filter.field.fieldPath] === expected
        }),
      )
      return Response.json(entries.slice(0, structuredQuery.limit).map(([id, data]) => ({
        document: encodeFirestoreDoc(projectId, databaseId, collection, id, data),
      })))
    }
    if (url === `${docsBase}:commit`) {
      commitCount += 1
      return Response.json({ writeResults: [] })
    }
    if (url.startsWith(`${docsBase}/`)) {
      const [collection, id] = url.slice(docsBase.length + 1).split('/').map(decodeURIComponent)
      const doc = store.get(collection)?.get(id)
      if (!doc) return new Response(null, { status: 404 })
      return Response.json(encodeFirestoreDoc(projectId, databaseId, collection, id, doc))
    }
    throw new Error(`Unexpected external fetch in test: ${url}`)
  }

  const env = {
    VITE_FIREBASE_PROJECT_ID: projectId,
    VITE_FIREBASE_DATABASE_ID: databaseId,
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({
      project_id: projectId,
      client_email: 'worker@edumuria-pre02b-test.iam.gserviceaccount.com',
      private_key: servicePem,
    }),
    EDUMURIA_BUCKET: {},
  }

  async function signUserToken(uid) {
    const now = Math.floor(Date.now() / 1000) - 10
    return new SignJWT({ auth_time: now })
      .setProtectedHeader({ alg: 'RS256', kid, typ: 'JWT' })
      .setSubject(uid)
      .setIssuer(`https://securetoken.google.com/${projectId}`)
      .setAudience(projectId)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(privateKey)
  }

  async function postData(uid, body) {
    const token = await signUserToken(uid)
    const response = await app.fetch(new Request('https://edumuria.test/api/data', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }), env)
    return { status: response.status, payload: await response.json() }
  }

  // pre02_deletion_history: Kepala Sekolah reads all school history, blocked cross-school.
  const kepsekDelAruna = await postData('uid-kepsek-aruna', { action: 'list', collection: 'pre02_deletion_history' })
  assert.equal(kepsekDelAruna.status, 200)
  assert.deepEqual(kepsekDelAruna.payload.rows.map((r) => r.id), [
    'del-aruna-g1-legacy', 'del-aruna-g1-uid', 'del-aruna-g2',
  ])
  assert.ok(kepsekDelAruna.payload.rows.every((r) => r.data.deleted === true && r.data.reactivateAllowed === false))

  const kepsekDelCrossList = await postData('uid-kepsek-aruna', {
    action: 'list', collection: 'pre02_deletion_history', npsn: 'bayu',
  })
  assert.equal(kepsekDelCrossList.status, 403)
  const kepsekDelCrossGet = await postData('uid-kepsek-aruna', {
    action: 'get', collection: 'pre02_deletion_history', id: 'del-bayu-g1',
  })
  assert.equal(kepsekDelCrossGet.status, 403)

  // pre02_deletion_history: Guru Kelas reads only own deletedBy (uid or legacyUsername) in same npsn.
  const guru1DelList = await postData('uid-guru-aruna-1', { action: 'list', collection: 'pre02_deletion_history' })
  assert.equal(guru1DelList.status, 200)
  assert.deepEqual(guru1DelList.payload.rows.map((r) => r.id), ['del-aruna-g1-legacy', 'del-aruna-g1-uid'])

  const guru1OwnGet = await postData('uid-guru-aruna-1', {
    action: 'get', collection: 'pre02_deletion_history', id: 'del-aruna-g1-legacy',
  })
  assert.equal(guru1OwnGet.status, 200)
  const guru1OtherTeacherGet = await postData('uid-guru-aruna-1', {
    action: 'get', collection: 'pre02_deletion_history', id: 'del-aruna-g2',
  })
  assert.equal(guru1OtherTeacherGet.status, 403)
  const guru1CrossSchoolGet = await postData('uid-guru-aruna-1', {
    action: 'get', collection: 'pre02_deletion_history', id: 'del-bayu-g1',
  })
  assert.equal(guru1CrossSchoolGet.status, 403)

  // pre02_deletion_history: Pengawas is denied (403).
  const pengawasDelList = await postData('uid-pengawas', {
    action: 'list', collection: 'pre02_deletion_history', npsn: 'aruna',
  })
  assert.equal(pengawasDelList.status, 403)
  const pengawasDelGet = await postData('uid-pengawas', {
    action: 'get', collection: 'pre02_deletion_history', id: 'del-aruna-g1-legacy',
  })
  assert.equal(pengawasDelGet.status, 403)

  // pre02_review_queue: Kepala Sekolah on own npsn & Super Admin allowed; Guru, Pengawas, cross-school denied.
  const kepsekRevAruna = await postData('uid-kepsek-aruna', { action: 'list', collection: 'pre02_review_queue' })
  assert.equal(kepsekRevAruna.status, 200)
  assert.deepEqual(kepsekRevAruna.payload.rows.map((r) => r.id), [
    'rev-aruna-hilang', 'rev-aruna-selisih', 'rev-aruna-indeks',
  ])
  const kepsekRevBayuList = await postData('uid-kepsek-aruna', {
    action: 'list', collection: 'pre02_review_queue', npsn: 'bayu',
  })
  assert.equal(kepsekRevBayuList.status, 403)
  const kepsekRevBayuGet = await postData('uid-kepsek-aruna', {
    action: 'get', collection: 'pre02_review_queue', id: 'rev-bayu-selisih',
  })
  assert.equal(kepsekRevBayuGet.status, 403)

  const guruRevList = await postData('uid-guru-aruna-1', { action: 'list', collection: 'pre02_review_queue' })
  assert.equal(guruRevList.status, 403)
  const pengawasRevList = await postData('uid-pengawas', {
    action: 'list', collection: 'pre02_review_queue', npsn: 'aruna',
  })
  assert.equal(pengawasRevList.status, 403)

  const adminRevAll = await postData('uid-super-admin', { action: 'list', collection: 'pre02_review_queue' })
  assert.equal(adminRevAll.status, 200)
  assert.equal(adminRevAll.payload.rows.length, 4)

  // Client commit writes to pre02_* are always rejected with 403 across all roles.
  for (const uid of ['uid-guru-aruna-1', 'uid-kepsek-aruna', 'uid-pengawas', 'uid-super-admin']) {
    for (const collection of ['pre02_deletion_history', 'pre02_review_queue']) {
      const writeAttempt = await postData(uid, {
        action: 'commit',
        changes: [{ collection, id: 'tulis-klien-1', op: 'create', data: { npsn: 'aruna' } }],
      })
      assert.equal(writeAttempt.status, 403)
    }
  }
  assert.equal(commitCount, 0)
})
