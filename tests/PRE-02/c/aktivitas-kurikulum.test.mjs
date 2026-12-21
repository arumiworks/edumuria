import assert from 'node:assert/strict'
import { test } from 'node:test'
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
