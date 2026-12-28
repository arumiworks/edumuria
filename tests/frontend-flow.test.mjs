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
const { applyStudentPromotion, createSchedule, subscribeClassBooks, subscribeSchedules } = await import(
  '../src/services/booksStore.ts'
)
const {
  saveAttendance,
  saveGrade,
  submitPublicRegistrationProfile,
  subscribeAttendance,
  subscribeGrades,
  subscribeUserProfile,
} = await import('../src/services/muriaStore.ts')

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

test('synthetic class, attendance, promotion book and grade subscribe map Hono rows', async (t) => {
  auth.currentUser = teacher()
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    if (body.collection === 'class_schedules') {
      return jsonOk({
        rows: [{ id: 'jadwal-1', data: { npsn: '20100001', kelas: '1A', mapel: 'Matematika', hari: 'Senin' } }],
      })
    }
    if (body.collection === 'attendance') {
      return jsonOk({
        rows: [{ id: 'hari-1', data: { npsn: '20100001', kelas: '1A', tanggal: '2026-01-05', entries: { 'siswa-sintetis': 'Hadir' } } }],
      })
    }
    if (body.collection === 'class_books') {
      return jsonOk({
        rows: [{ id: 'buku-1', data: { npsn: '20100001', bookType: 'kenaikan', subjek: 'Siti Contoh', kelas: '1A' } }],
      })
    }
    return jsonOk({
      rows: [{
        id: 'nilai-1',
        data: {
          npsn: '20100001',
          studentId: 'siswa-sintetis',
          namaSiswa: 'Siti Contoh',
          mapel: 'Matematika',
          formatif: 80,
          sumatif: 82,
          pts: 78,
          pas: 84,
        },
      }],
    })
  })
  const seen = { schedules: [], attendance: [], books: [], grades: [] }
  const stopSchedules = subscribeSchedules(
    (items) => seen.schedules.push(items.map((item) => item.mapel)),
    (error) => seen.schedules.push(error.message),
    { npsn: '20100001' },
  )
  const stopAttendance = subscribeAttendance(
    (items) => seen.attendance.push(items.map((item) => item.entries['siswa-sintetis'])),
    (error) => seen.attendance.push(error.message),
    { npsn: '20100001' },
  )
  const stopBooks = subscribeClassBooks(
    (items) => seen.books.push(items.map((item) => item.subjek)),
    (error) => seen.books.push(error.message),
    { npsn: '20100001' },
  )
  const stopGrades = subscribeGrades(
    (items) => seen.grades.push(items.map((item) => item.namaSiswa)),
    (error) => seen.grades.push(error.message),
    { npsn: '20100001' },
  )
  await new Promise((resolve) => setTimeout(resolve, 30))
  stopSchedules()
  stopAttendance()
  stopBooks()
  stopGrades()
  assert.deepEqual(seen.schedules, [['Matematika']])
  assert.deepEqual(seen.attendance, [['Hadir']])
  assert.deepEqual(seen.books, [['Siti Contoh']])
  assert.deepEqual(seen.grades, [['Siti Contoh']])
})

test('synthetic registration writes a pending profile through schoolApi', async (t) => {
  auth.currentUser = teacher()
  const mock = t.mock.method(globalThis, 'fetch', async () => jsonOk({ ok: true }))
  await submitPublicRegistrationProfile('guru-sintetis', {
    nama: 'Guru Contoh',
    nip: '1980001',
    role: 'Guru Kelas',
    npsn: '20100001',
    namaSekolah: 'SD Contoh',
    bentukSekolah: 'SD',
    kecamatan: 'Kota',
    desa: 'Desa Contoh',
    kodePos: '59311',
    alamatSekolah: 'Alamat sintetis',
    email: 'guru.contoh@edumuria.id',
  })
  const body = JSON.parse(mock.mock.calls[0].arguments[1].body)
  assert.equal(body.action, 'commit')
  assert.equal(body.changes[0].collection, 'users')
  assert.equal(body.changes[0].id, 'guru-sintetis')
  assert.equal(body.changes[0].data.approvalStatus, 'pending')
  assert.equal(body.changes[0].data.npsn, '20100001')
  assert.equal(body.changes[0].data.nama, 'Guru Contoh')
})

test('synthetic profile subscribe maps approval without a real account', async (t) => {
  auth.currentUser = teacher()
  t.mock.method(globalThis, 'fetch', async () =>
    jsonOk({
      rows: [{
        id: 'guru-sintetis',
        data: {
          nama: 'Guru Contoh',
          role: 'Guru Kelas',
          approvalStatus: 'approved',
          npsn: '20100001',
          namaSekolah: 'SD Contoh',
        },
      }],
    }),
  )
  const seen = []
  const stop = subscribeUserProfile(
    'guru-sintetis',
    'guru.contoh@edumuria.id',
    'Guru Contoh',
    (profile, exists) => seen.push({ exists, status: profile?.approvalStatus, npsn: profile?.npsn }),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, [{ exists: true, status: 'approved', npsn: '20100001' }])
})
