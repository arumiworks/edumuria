import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { planRecords } from '../../../scripts/rekonsiliasi/plan.mjs'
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
