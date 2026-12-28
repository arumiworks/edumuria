import assert from 'node:assert/strict'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import {
  KIND,
  LISTING,
  classifyEtag,
  compareContent,
  compareIds,
  compareRecovery,
  compareSchoolBundle,
  conclude,
  excludeSystemConfig,
  inspectPackage,
  md5,
  sha256,
  walkObjectListing,
} from './banding.mjs'
import {
  SCHOOL_A,
  SCHOOL_B,
  correctPackage,
  gzipJson,
  objectRecord,
} from './rekaan.mjs'

test('paket rekaan yang benar menghasilkan kesimpulan lengkap', () => {
  const fixture = correctPackage()
  const result = compareSchoolBundle(fixture)
  assert.equal(result.completeConclusion, true)
  assert.equal(result.blocked, false)
  assert.equal(result.idComplete, true)
  assert.equal(result.contentComplete, true)
  assert.equal(result.recoveryComplete, true)
  assert.equal(result.kinds.id.kind, KIND.ID)
  assert.equal(result.kinds.content.kind, KIND.CONTENT)
  assert.equal(result.kinds.recovery.kind, KIND.RECOVERY)
})

test('indeks yatim memblokir kesimpulan lengkap', () => {
  const fixture = correctPackage()
  fixture.index = [
    { itemId: 'modul-rekaan-1', schoolId: SCHOOL_A },
    { itemId: 'modul-yatim-rekaan', schoolId: SCHOOL_A },
  ]
  const inspected = inspectPackage({
    bytes: fixture.packageBytes,
    expectedSchool: SCHOOL_A,
    objects: fixture.objects,
    index: fixture.index,
  })
  assert.equal(inspected.ok, false)
  assert.equal(inspected.reason, 'orphan_index')
  assert.deepEqual(inspected.orphanIndex, ['modul-yatim-rekaan'])
  const result = compareSchoolBundle(fixture)
  assert.equal(result.completeConclusion, false)
  assert.equal(result.blocked, true)
  assert.equal(result.packageOk, false)
})

test('berkas rusak tidak dianggap isi sah dan memblokir kesimpulan', () => {
  const fixture = correctPackage()
  const corrupt = Buffer.from('bukan-gzip-rekaan')
  const inspected = inspectPackage({
    bytes: corrupt,
    expectedSchool: SCHOOL_A,
    objects: fixture.objects,
    index: fixture.index,
  })
  assert.equal(inspected.readable, false)
  assert.equal(inspected.reason, 'corrupt')
  fixture.packageBytes = corrupt
  fixture.recoveryRestored = [
    { id: 'paket-rekaan-aruna', kind: 'package', ok: false },
    { id: 'modul-rekaan-1', kind: 'module', ok: true },
  ]
  const result = compareSchoolBundle(fixture)
  assert.equal(result.completeConclusion, false)
  assert.equal(result.blocked, true)
  assert.equal(result.recoveryComplete, false)
})

test('ID tertukar antarsekolah memblokir kesimpulan lengkap', () => {
  const fixture = correctPackage()
  const swapped = gzipJson({
    v: 1,
    schoolId: SCHOOL_A,
    students: [{ id: 'siswa-rekaan-bayu', schoolId: SCHOOL_B }],
    modules: [{ id: 'modul-rekaan-1', schoolId: SCHOOL_A }],
  })
  const inspected = inspectPackage({
    bytes: swapped,
    expectedSchool: SCHOOL_A,
    objects: fixture.objects,
    index: fixture.index,
  })
  assert.equal(inspected.ok, false)
  assert.equal(inspected.reason, 'school_swap')
  assert.deepEqual(inspected.swappedIds, ['siswa-rekaan-bayu'])
  fixture.packageBytes = swapped
  const result = compareSchoolBundle(fixture)
  assert.equal(result.completeConclusion, false)
  assert.equal(result.blocked, true)
})

test('daftar terpotong memblokir kesimpulan lengkap meski halaman pertama cocok', () => {
  const fixture = correctPackage()
  const first = fixture.objects[0]
  fixture.pages = [{
    cursor: null,
    objects: [first],
    nextCursor: 'kursor-rekaan-2',
    truncated: true,
    access: 'ok',
  }]
  const listing = walkObjectListing(fixture.pages)
  assert.equal(listing.status, LISTING.PARTIAL)
  assert.equal(listing.listingComplete, false)
  assert.equal(listing.cursorFinished, false)
  const result = compareSchoolBundle(fixture)
  assert.equal(result.partial, true)
  assert.equal(result.completeConclusion, false)
  assert.equal(result.blocked, true)
  assert.equal(result.kinds.id.missing.length, 0)
  assert.ok(result.kinds.id.unobserved.length > 0)
})

test('hasil sebagian tidak boleh menjadi kesimpulan lengkap', () => {
  const blocked = conclude({
    listing: { listingComplete: false, accessFailure: false },
    id: { complete: true, listingComplete: false, unobserved: ['x'] },
    content: { complete: true, listingComplete: false, unobserved: ['x'] },
    recovery: { complete: true, listingComplete: false, unobserved: ['x'] },
    package: { ok: true },
  })
  assert.equal(blocked.partial, true)
  assert.equal(blocked.completeConclusion, false)
  assert.equal(blocked.blocked, true)
})

test('bukti ID, isi dan pemulihan adalah jenis hasil terpisah', () => {
  const body = Buffer.from('isi-sama')
  const baseline = [{
    id: 'berkas-rekaan-1',
    name: 'berkas-rekaan-1.bin',
    size: body.length,
    sha256: sha256(body),
    md5: md5(body),
  }]
  const sameIdDifferentBody = Buffer.from('isi-berubah')
  const observed = [{
    id: 'berkas-rekaan-1',
    name: 'berkas-rekaan-1.bin',
    size: sameIdDifferentBody.length,
    sha256: sha256(sameIdDifferentBody),
    md5: md5(sameIdDifferentBody),
    etag: `"${md5(sameIdDifferentBody)}"`,
  }]
  const id = compareIds({
    baselineIds: ['berkas-rekaan-1'],
    observedIds: ['berkas-rekaan-1'],
    listingComplete: true,
  })
  const content = compareContent({ baseline, observed, listingComplete: true })
  const recovery = compareRecovery({
    required: [{ id: 'berkas-rekaan-1', kind: 'module' }],
    restored: [{ id: 'berkas-rekaan-1', kind: 'module', ok: true, summaryOnly: true }],
    listingComplete: true,
  })
  assert.equal(id.kind, KIND.ID)
  assert.equal(content.kind, KIND.CONTENT)
  assert.equal(recovery.kind, KIND.RECOVERY)
  assert.equal(id.complete, true)
  assert.equal(content.complete, false)
  assert.equal(content.changed[0].reason, 'digest')
  assert.equal(recovery.complete, false)
  assert.deepEqual(recovery.summaryOnly, ['berkas-rekaan-1'])
  const result = conclude({
    listing: { listingComplete: true, accessFailure: false },
    id,
    content,
    recovery,
    package: { ok: true },
  })
  assert.equal(result.idComplete, true)
  assert.equal(result.contentComplete, false)
  assert.equal(result.recoveryComplete, false)
  assert.equal(result.completeConclusion, false)
})

test('kegagalan akses berbeda dari daftar kosong dan objek hilang', () => {
  const denied = walkObjectListing([{ access: 'denied', objects: [], nextCursor: null }])
  assert.equal(denied.status, LISTING.ACCESS_FAILURE)
  assert.equal(denied.listingComplete, false)
  const empty = walkObjectListing([{ access: 'ok', objects: [], nextCursor: null, truncated: false }])
  assert.equal(empty.status, LISTING.EMPTY)
  assert.equal(empty.listingComplete, true)
  const emptyObject = objectRecord({
    id: 'objek-kosong-rekaan',
    name: 'objek-kosong-rekaan.bin',
    body: Buffer.alloc(0),
    schoolId: SCHOOL_A,
  })
  const withEmpty = walkObjectListing([{
    access: 'ok',
    objects: [emptyObject],
    nextCursor: null,
    truncated: false,
  }])
  assert.deepEqual(withEmpty.emptyObjects, ['objek-kosong-rekaan.bin'])
  const ids = compareIds({
    baselineIds: ['objek-hilang-rekaan'],
    observedIds: [],
    listingComplete: true,
  })
  assert.deepEqual(ids.missing, ['objek-hilang-rekaan'])
})

test('kursor harus bergerak sampai tuntas sebelum daftar dianggap lengkap', () => {
  const page1 = objectRecord({
    id: 'objek-rekaan-1',
    name: 'objek-rekaan-1.bin',
    body: 'satu',
    schoolId: SCHOOL_A,
  })
  const page2 = objectRecord({
    id: 'objek-rekaan-2',
    name: 'objek-rekaan-2.bin',
    body: 'dua',
    schoolId: SCHOOL_A,
  })
  const complete = walkObjectListing([
    { access: 'ok', cursor: null, objects: [page1], nextCursor: 'c2', truncated: true },
    { access: 'ok', cursor: 'c2', objects: [page2], nextCursor: null, truncated: false },
  ])
  assert.equal(complete.listingComplete, true)
  assert.equal(complete.pagesRead, 2)
  assert.equal(complete.objects.length, 2)
  const stuck = walkObjectListing([
    { access: 'ok', cursor: null, objects: [page1], nextCursor: 'c2', truncated: true },
    { access: 'ok', cursor: 'salah', objects: [page2], nextCursor: null, truncated: false },
  ])
  assert.equal(stuck.listingComplete, false)
  assert.equal(stuck.status, LISTING.PARTIAL)
})

test('ETag multipart tidak diperlakukan sebagai MD5', () => {
  const multipart = classifyEtag('"d41d8cd98f00b204e9800998ecf8427e-2"')
  assert.equal(multipart.usableAsMd5, false)
  assert.equal(multipart.reason, 'multipart')
  const shaped = classifyEtag('"d41d8cd98f00b204e9800998ecf8427e"')
  assert.equal(shaped.usableAsMd5, true)
  const body = Buffer.from('isi-etag')
  const content = compareContent({
    baseline: [{
      id: 'etag-rekaan',
      name: 'etag-rekaan.bin',
      size: body.length,
      sha256: sha256(body),
      md5: md5(body),
    }],
    observed: [{
      id: 'etag-rekaan',
      name: 'etag-rekaan.bin',
      size: body.length,
      sha256: sha256(body),
      etag: `"${md5(body)}-3"`,
    }],
    listingComplete: true,
  })
  assert.equal(content.complete, true)
  assert.equal(content.etagNotMd5[0].reason, 'multipart')
})

test('ID hilang, tambahan sah, duplikat dan perubahan isi dibedakan', () => {
  const ids = compareIds({
    baselineIds: ['a', 'b', 'c'],
    observedIds: ['a', 'b', 'b', 'd', 'e'],
    extraAllowed: ['d'],
    listingComplete: true,
  })
  assert.deepEqual(ids.missing, ['c'])
  assert.deepEqual(ids.duplicates, ['b'])
  assert.deepEqual(ids.extraExplained, ['d'])
  assert.deepEqual(ids.extraOpen, ['e'])
  assert.equal(ids.complete, false)
})

test('system_config dipisahkan dari target impor', () => {
  const names = excludeSystemConfig(['students', 'users', 'system_config', 'institutions'])
  assert.deepEqual(names, ['students', 'users', 'institutions'])
})

test('skema paket yang salah ditolak tanpa membuka isi sekolah lain', () => {
  const bytes = gzipSync(Buffer.from(JSON.stringify({ v: 2, schoolId: SCHOOL_A })))
  const inspected = inspectPackage({
    bytes,
    expectedSchool: SCHOOL_A,
    objects: [],
    index: [],
  })
  assert.equal(inspected.schemaOk, false)
  assert.equal(inspected.reason, 'schema')
})

test('ringkasan tidak menggantikan bukti pemulihan rincian', () => {
  const recovery = compareRecovery({
    required: [
      { id: 'aktivitas-rekaan-1', kind: 'activity_detail' },
      { id: 'koreksi-rekaan-1', kind: 'attendance_correction' },
    ],
    restored: [
      { id: 'aktivitas-rekaan-1', kind: 'activity_detail', ok: true, summaryOnly: true },
      { id: 'koreksi-rekaan-1', kind: 'attendance_correction', ok: true },
    ],
    listingComplete: true,
  })
  assert.equal(recovery.complete, false)
  assert.deepEqual(recovery.summaryOnly, ['aktivitas-rekaan-1'])
  assert.equal(recovery.matched, 1)
})
