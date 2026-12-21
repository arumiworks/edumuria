import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../../../worker/index.ts'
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
