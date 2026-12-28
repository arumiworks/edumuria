import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { auth } from './stubs/firebase-auth.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const stubUrl = pathToFileURL(join(root, 'tests/stubs/firebase-auth.mjs')).href

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === './firebase' && String(context.parentURL).includes('/src/lib/schoolApi.ts')) {
      return { url: stubUrl, shortCircuit: true }
    }
    if (
      String(context.parentURL).includes('/src/') &&
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.(?:[cm]?js|ts|json)$/.test(specifier)
    ) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
})

function installDom() {
  globalThis.document = {
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  }
  globalThis.window = {
    setTimeout,
    clearTimeout,
    addEventListener() {},
    removeEventListener() {},
  }
}

installDom()

const { createStudent, subscribeStudents } = await import('../src/services/students.ts')
const { applyStudentPromotion, createSchedule } = await import('../src/services/booksStore.ts')
const { saveAttendance, saveGrade } = await import('../src/services/muriaStore.ts')

function teacher() {
  return {
    uid: 'guru-sintetis',
    async getIdToken() {
      return 'token-sintetis'
    },
  }
}

function jsonOk(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

const syntheticStudent = {
  nis: '1001',
  nama: 'Siti Contoh',
  kelas: '1A',
  jenisKelamin: 'P',
  tanggalLahir: '2018-01-02',
  namaWali: 'Wali Contoh',
  telepon: '0800000000',
  alamat: 'Alamat sintetis',
  status: 'Aktif',
  npsn: '20100001',
  namaSekolah: 'SD Contoh',
  isDummy: true,
}

test('synthetic student create goes through schoolApi commit', async (t) => {
  auth.currentUser = teacher()
  const mock = t.mock.method(globalThis, 'fetch', async () => jsonOk({ ok: true }))
  const id = await createStudent(syntheticStudent, 'guru-sintetis')
  assert.equal(typeof id, 'string')
  assert.ok(id.length > 8)
  const body = JSON.parse(mock.mock.calls[0].arguments[1].body)
  assert.equal(body.action, 'commit')
  assert.equal(body.changes[0].collection, 'students')
  assert.equal(body.changes[0].op, 'create')
  assert.equal(body.changes[0].data.nama, 'Siti Contoh')
  assert.equal(body.changes[0].data.npsn, '20100001')
  assert.equal(body.changes[0].data.isDummy, true)
})

test('synthetic student subscribe maps Hono rows without real records', async (t) => {
  auth.currentUser = teacher()
  t.mock.method(globalThis, 'fetch', async () =>
    jsonOk({
      rows: [
        {
          id: 'siswa-sintetis',
          data: { ...syntheticStudent, createdAt: { $timestamp: '2026-01-02T00:00:00.000Z' } },
        },
      ],
    }),
  )
  const seen = []
  const stop = subscribeStudents(
    (students) => seen.push(students.map((item) => item.nama)),
    (error) => seen.push(error.message),
    { npsn: '20100001' },
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, [['Siti Contoh']])
})

test('synthetic class, attendance, promotion and grade writes use schoolApi', async (t) => {
  auth.currentUser = teacher()
  const bodies = []
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    bodies.push(JSON.parse(init.body))
    return jsonOk({ ok: true })
  })

  await createSchedule(
    {
      hari: 'Senin',
      jamKe: '1',
      waktu: '07.00-07.35',
      kelas: '1A',
      mapel: 'Matematika',
      guru: 'Guru Contoh',
      ruang: 'R1',
      npsn: '20100001',
      isDummy: true,
    },
    'guru-sintetis',
  )
  await saveAttendance('2026-01-05', '1A', { 'siswa-sintetis': 'Hadir' }, 'guru-sintetis', '20100001')
  await applyStudentPromotion(
    'siswa-sintetis',
    '2A',
    'Aktif',
    {
      bookType: 'kenaikan',
      tanggal: '2026-06-20',
      kelas: '1A',
      judul: 'Kenaikan sintetis',
      subjek: 'Siti Contoh',
      kategori: 'Naik',
      status: 'Selesai',
      detail: 'Data sintetis',
      tindakLanjut: '-',
      npsn: '20100001',
      isDummy: true,
    },
    'guru-sintetis',
  )
  await saveGrade(
    {
      studentId: 'siswa-sintetis',
      nis: '1001',
      namaSiswa: 'Siti Contoh',
      kelas: '1A',
      mapel: 'Matematika',
      semester: 'Ganjil',
      formatif: 80,
      sumatif: 82,
      pts: 78,
      pas: 84,
      npsn: '20100001',
      isDummy: true,
    },
    'guru-sintetis',
  )

  assert.equal(bodies[0].changes[0].collection, 'class_schedules')
  assert.equal(bodies[1].changes[0].collection, 'attendance')
  assert.equal(bodies[1].changes[0].id, '20100001__2026-01-05__1A')
  assert.equal(bodies[2].action, 'commit')
  assert.equal(bodies[2].changes[0].collection, 'students')
  assert.equal(bodies[2].changes[0].data.kelas, '2A')
  assert.equal(bodies[2].changes[1].collection, 'class_books')
  assert.equal(bodies[3].changes[0].collection, 'grades')
  assert.equal(bodies[3].changes[0].data.namaSiswa, 'Siti Contoh')
})
