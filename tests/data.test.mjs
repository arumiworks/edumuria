import test from 'node:test'
import assert from 'node:assert/strict'
import { expandSupervisorSchools, toPrincipal } from '../worker/auth.ts'
import { schoolData } from '../worker/data.ts'
import { ConflictError } from '../worker/firestore.ts'

const teacherA = {
  uid: 'guru-a', admin: false, status: 'approved', approved: true,
  role: 'Guru Kelas', npsn: 'A', schools: ['A'],
}
const teacherB = { ...teacherA, uid: 'guru-b', npsn: 'B', schools: ['B'] }
const mapelA = { ...teacherA, uid: 'mapel-a', role: 'Guru Mapel' }
const principalA = { ...teacherA, uid: 'ks-a', role: 'Kepala Sekolah' }
const supervisor = {
  uid: 'pengawas', admin: false, status: 'approved', approved: true,
  role: 'Pengawas', npsn: 'A', schools: ['A', 'C'],
}
const admin = {
  uid: 'root', admin: true, status: 'approved', approved: true,
  role: 'Super Admin', npsn: '', schools: [],
}
const pending = {
  uid: 'baru', admin: false, status: 'pending', approved: false,
  role: '', npsn: '', schools: [],
}
const missing = { ...pending, uid: 'tanpa-profil', status: 'missing' }
const blocked = { ...pending, uid: 'blokir', status: 'rejected' }

function memory(seed = {}) {
  const tables = new Map()
  const log = { get: [], getMany: [], list: [], commit: [] }
  let clock = 1
  const stamp = () => 'v' + clock++
  for (const [name, docs] of Object.entries(seed)) {
    tables.set(name, new Map(Object.entries(docs).map(([id, data]) => [id, { data: { ...data }, version: 'v0' }])))
  }
  const col = name => {
    if (!tables.has(name)) tables.set(name, new Map())
    return tables.get(name)
  }
  const db = {
    log,
    leak: false,
    failCommit: false,
    async get(collection, id) {
      log.get.push([collection, id])
      const row = col(collection).get(id)
      return row ? { id, data: { ...row.data }, version: row.version } : null
    },
    async getMany(collection, ids) {
      log.getMany = log.getMany ?? []
      log.getMany.push([collection, [...ids]])
      return ids.map(id => {
        const row = col(collection).get(id)
        return row ? { id, data: { ...row.data }, version: row.version } : null
      })
    },
    async list(collection, query) {
      log.list.push({ collection, query: { ...query } })
      let rows = [...col(collection).entries()].map(([id, row]) => ({
        id, data: { ...row.data }, version: row.version,
      }))
      if (!db.leak) {
        if (query.npsn !== undefined) rows = rows.filter(row => row.data.npsn === query.npsn)
        if (query.npsnIn !== undefined) rows = rows.filter(row => query.npsnIn.includes(row.data.npsn))
        if (query.dummy !== undefined) rows = rows.filter(row => row.data.isDummy === query.dummy)
      }
      if (query.order) {
        rows.sort((a, b) => String(a.data[query.order] ?? '').localeCompare(String(b.data[query.order] ?? '')))
        if (query.dir === 'desc') rows.reverse()
      } else {
        rows.sort((a, b) => a.id.localeCompare(b.id))
      }
      if (query.startAfter) {
        const index = rows.findIndex(row => row.id === query.startAfter)
        rows = index >= 0 ? rows.slice(index + 1) : rows
      }
      return rows.slice(0, query.limit)
    },
    async commit(changes) {
      log.commit.push(changes)
      if (db.failCommit) throw new ConflictError('Data berubah. Muat ulang sebelum menyimpan.')
      const backup = new Map([...tables].map(([name, docs]) => [name, new Map(
        [...docs].map(([id, row]) => [id, { data: { ...row.data }, version: row.version }]),
      )]))
      try {
        for (const change of changes) {
          const store = col(change.collection)
          const old = store.get(change.id)
          if (change.op === 'create') {
            if (old) throw new ConflictError('Data berubah. Muat ulang sebelum menyimpan.')
            store.set(change.id, { data: { ...change.data }, version: stamp() })
            continue
          }
          if (!old) throw new ConflictError('Data berubah. Muat ulang sebelum menyimpan.')
          if (change.version && old.version !== change.version) {
            throw new ConflictError('Data berubah. Muat ulang sebelum menyimpan.')
          }
          if (change.op === 'delete') store.delete(change.id)
          else {
            const data = change.op === 'replace' ? { ...change.data } : { ...old.data, ...change.data }
            store.set(change.id, { data, version: stamp() })
          }
        }
      } catch (error) {
        tables.clear()
        for (const [name, docs] of backup) tables.set(name, docs)
        throw error
      }
    },
    snapshot(collection) {
      return Object.fromEntries([...col(collection)].map(([id, row]) => [id, row.data]))
    },
  }
  return db
}

async function call(db, user, body, profile = null, bootstrap = null) {
  const response = await schoolData(body, user, db, profile, bootstrap)
  return { status: response.status, json: await response.json() }
}

const students = {
  students: {
    'siswa-a': { npsn: 'A', nama: 'Siswa A', kelas: 'Kelas 4A', nis: '01' },
    'siswa-a5': { npsn: 'A', nama: 'Siswa A5', kelas: 'Kelas 5A', nis: '02' },
    'siswa-b': { npsn: 'B', nama: 'Siswa B', kelas: 'Kelas 4A', nis: '03' },
    'siswa-c': { npsn: 'C', nama: 'Siswa C', kelas: 'Kelas 4A', nis: '04' },
    'siswa-lama': { nama: 'Tanpa NPSN', kelas: 'Kelas 1A', nis: '05' },
    'siswa-dummy': { npsn: 'A', nama: 'Dummy A', kelas: 'Kelas 4A', isDummy: true },
  },
}

test('pending, blocked and profile-less accounts cannot read school data', async () => {
  const db = memory(students)
  for (const user of [pending, missing, blocked]) {
    const listed = await call(db, user, { action: 'list', collection: 'students', npsn: 'A' })
    assert.equal(listed.status, 403)
    const written = await call(db, user, { action: 'commit', changes: [{
      collection: 'students', id: 'x', op: 'create', data: { npsn: 'A', nama: 'X' },
    }] })
    assert.equal(written.status, 403)
  }
  assert.equal(db.log.list.length, 0)
  assert.equal(db.log.commit.length, 0)
})

test('school A cannot read or write school B; admin move hides the record from A', async () => {
  const db = memory(students)
  const own = await call(db, teacherA, { action: 'list', collection: 'students' })
  assert.equal(own.status, 200)
  assert.deepEqual(own.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-dummy'])
  assert.equal(db.log.list[0].query.npsn, 'A')
  const other = await call(db, teacherA, { action: 'list', collection: 'students', npsn: 'B' })
  assert.equal(other.status, 403)
  const crossWrite = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-b', op: 'update', data: { nama: 'Diubah' },
  }] })
  assert.equal(crossWrite.status, 403)
  const moved = await call(db, admin, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a', op: 'update', data: { npsn: 'B' },
  }] })
  assert.equal(moved.status, 200)
  const after = await call(db, teacherA, { action: 'list', collection: 'students' })
  assert.equal(after.json.rows.some(row => row.id === 'siswa-a'), false)
  const schoolB = await call(db, teacherB, { action: 'list', collection: 'students' })
  assert.equal(schoolB.json.rows.some(row => row.id === 'siswa-a'), true)
})

test('legacy documents without npsn stay hidden from school users and visible to admin', async () => {
  const db = memory(students)
  db.leak = true
  const teacher = await call(db, teacherA, { action: 'list', collection: 'students' })
  assert.equal(teacher.json.rows.some(row => row.id === 'siswa-lama'), false)
  assert.equal(teacher.json.rows.some(row => row.id === 'siswa-b'), false)
  const listed = await call(db, admin, { action: 'list', collection: 'students' })
  assert.equal(listed.json.rows.some(row => row.id === 'siswa-lama'), true)
})

test('profile reads strip private fields and self-updates cannot change role or npsn', async () => {
  const profile = {
    id: 'guru-a', version: 'v0',
    data: {
      nama: 'Guru A', role: 'Guru Kelas', npsn: 'A', approvalStatus: 'approved',
      email: 'a@example.test', geminiApiKey: 'secret', kelasAmpuan: 'Kelas 4A',
      mataPelajaran: 'Guru Kelas',
    },
  }
  const db = memory({ users: { 'guru-a': profile.data } })
  const own = await call(db, teacherA, { action: 'get', collection: 'users', id: 'guru-a' }, profile)
  assert.equal(own.status, 200)
  assert.equal(own.json.rows[0].data.nama, 'Guru A')
  assert.equal('geminiApiKey' in own.json.rows[0].data, false)
  const listed = await call(db, admin, { action: 'list', collection: 'users' })
  assert.equal('geminiApiKey' in listed.json.rows[0].data, false)
  const role = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'users', id: 'guru-a', op: 'update', data: { role: 'Super Admin' },
  }] })
  assert.equal(role.status, 403)
  const npsn = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'users', id: 'guru-a', op: 'update', data: { npsn: 'B' },
  }] })
  assert.equal(npsn.status, 403)
  const assignment = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'users', id: 'guru-a', op: 'update',
    data: { kelasAmpuan: 'Kelas 5A', mataPelajaran: 'Matematika' },
  }] })
  assert.equal(assignment.status, 200)
  assert.equal(db.snapshot('users')['guru-a'].kelasAmpuan, 'Kelas 5A')
})

test('class and subject assignment scopes reads when set and stays school-wide when empty', async () => {
  const db = memory({
    ...students,
    attendance: {
      'hadir-4a': { npsn: 'A', kelas: 'Kelas 4A', tanggal: '2026-01-01' },
      'hadir-5a': { npsn: 'A', kelasNama: 'Kelas 5A', tanggal: '2026-01-01' },
    },
    grades: {
      'nilai-4a-mtk': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'Matematika', nilaiAkhir: 80 },
      'nilai-5a-mtk': { npsn: 'A', className: 'Kelas 5A', mapel: 'Matematika', nilaiAkhir: 70 },
      'nilai-4a-ipa': { npsn: 'A', kelas: 'Kelas 4A', mataPelajaran: 'IPAS', nilaiAkhir: 75 },
    },
    formative_grades: {
      'formatif-mtk': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'Matematika' },
      'formatif-ipa': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'IPAS' },
    },
    student_faces: {
      'siswa-a': { npsn: 'A', studentId: 'siswa-a', kelas: 'Kelas 4A', consentGiven: true },
      'siswa-a5': { npsn: 'A', studentId: 'siswa-a5', kelas: 'Kelas 5A', consentGiven: true },
    },
    journals: {
      'jurnal-4a': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'Matematika' },
      'jurnal-5a': { npsn: 'A', kelas: 'Kelas 5A', mapel: 'Matematika' },
      'jurnal-umum': { npsn: 'A', mapel: 'Matematika' },
    },
  })
  const assignedClass = { ...teacherA, kelasAmpuan: 'Kelas 4A', mataPelajaran: '' }
  const assignedMapel = { ...mapelA, kelasAmpuan: '', mataPelajaran: 'Matematika' }
  const openClass = { ...teacherA, kelasAmpuan: '', mataPelajaran: '' }
  const openMapel = { ...mapelA, kelasAmpuan: '', mataPelajaran: '' }

  const scopedStudents = await call(db, assignedClass, { action: 'list', collection: 'students' })
  assert.deepEqual(scopedStudents.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-dummy'])
  assert.deepEqual((await call(db, assignedClass, { action: 'list', collection: 'attendance' })).json.rows.map(row => row.id), ['hadir-4a'])
  assert.deepEqual((await call(db, assignedClass, { action: 'list', collection: 'grades' })).json.rows.map(row => row.id).sort(), ['nilai-4a-ipa', 'nilai-4a-mtk'])
  assert.deepEqual((await call(db, assignedClass, { action: 'list', collection: 'student_faces' })).json.rows.map(row => row.id), ['siswa-a'])
  assert.deepEqual((await call(db, assignedClass, { action: 'list', collection: 'journals' })).json.rows.map(row => row.id).sort(), ['jurnal-4a', 'jurnal-umum'])

  const scopedGrades = await call(db, assignedMapel, { action: 'list', collection: 'grades' })
  assert.deepEqual(scopedGrades.json.rows.map(row => row.id).sort(), ['nilai-4a-mtk', 'nilai-5a-mtk'])
  assert.deepEqual((await call(db, assignedMapel, { action: 'list', collection: 'formative_grades' })).json.rows.map(row => row.id), ['formatif-mtk'])
  assert.deepEqual((await call(db, assignedMapel, { action: 'list', collection: 'students' })).json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-dummy'])

  const wideStudents = await call(db, openClass, { action: 'list', collection: 'students' })
  assert.deepEqual(wideStudents.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-dummy'])
  assert.equal((await call(db, openMapel, { action: 'list', collection: 'grades' })).json.rows.length, 3)
  assert.equal((await call(db, principalA, { action: 'list', collection: 'students' })).json.rows.length, 3)
  assert.equal((await call(db, supervisor, { action: 'list', collection: 'students', npsn: 'A' })).json.rows.length, 3)

  const outside = await call(db, assignedClass, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a5', op: 'update', data: { nama: 'Diubah' },
  }] })
  assert.equal(outside.status, 403)
  const moved = await call(db, assignedClass, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a', op: 'update', data: { kelas: 'Kelas 5A' },
  }] })
  assert.equal(moved.status, 403)
  const own = await call(db, assignedClass, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'Siswa 4A' },
  }] })
  assert.equal(own.status, 200)
  const mixedCase = { ...assignedClass, kelasAmpuan: 'kelas 4a' }
  assert.deepEqual((await call(db, mixedCase, { action: 'list', collection: 'students' })).json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-dummy'])
})

test('query limits, invalid order and dummy filters are enforced', async () => {
  const db = memory(students)
  for (const limit of [0, 1501, 1.5, 'banyak']) {
    assert.equal((await call(db, teacherA, { action: 'list', collection: 'students', limit })).status, 400)
  }
  assert.equal((await call(db, teacherA, { action: 'list', collection: 'students', order: 'nama' })).status, 400)
  assert.equal((await call(db, teacherA, { action: 'list', collection: 'students', dummy: true })).status, 403)
  const limited = await call(db, teacherA, { action: 'list', collection: 'students', limit: 1, order: 'createdAt' })
  assert.equal(limited.status, 200)
  assert.equal(limited.json.rows.length, 1)
  assert.equal(db.log.list.at(-1).query.order, 'createdAt')
})

test('unauthorized commit is denied before write; authorized batch is one atomic commit', async () => {
  const db = memory(students)
  const mixed = await call(db, teacherA, { action: 'commit', changes: [
    { collection: 'students', id: 'baru-a', op: 'create', data: { npsn: 'A', nama: 'Baru' } },
    { collection: 'students', id: 'siswa-b', op: 'update', data: { nama: 'X' } },
  ] })
  assert.equal(mixed.status, 403)
  assert.equal(db.log.commit.length, 0)
  assert.equal(db.snapshot('students')['baru-a'], undefined)
  const okBatch = await call(db, teacherA, { action: 'commit', changes: [
    { collection: 'students', id: 'baru-a', op: 'create', data: { npsn: 'A', nama: 'Baru' } },
    { collection: 'attendance', id: 'hari-a', op: 'create', data: { npsn: 'A', tanggal: '2026-01-01' } },
  ] })
  assert.equal(okBatch.status, 200)
  assert.equal(db.log.commit.length, 1)
  assert.equal(db.log.commit[0].length, 2)
  db.failCommit = true
  await assert.rejects(schoolData({
    action: 'commit',
    changes: [{ collection: 'students', id: 'siswa-a5', op: 'update', data: { nama: 'Ubah' } }],
  }, teacherA, db, null, null), error => error instanceof ConflictError && error.status === 409)
})

test('retrying a create after success conflicts instead of duplicating the write', async () => {
  const db = memory(students)
  const change = { collection: 'students', id: 'ulang', op: 'create', data: { npsn: 'A', nama: 'Ulang' } }
  assert.equal((await call(db, teacherA, { action: 'commit', changes: [change] })).status, 200)
  await assert.rejects(
    schoolData({ action: 'commit', changes: [change] }, teacherA, db, null, null),
    error => error instanceof ConflictError,
  )
  assert.equal(Object.keys(db.snapshot('students')).filter(id => id === 'ulang').length, 1)
})

test('supervisor lists assigned schools, skips exclusions, and cannot read faces or books', async () => {
  const db = memory({
    ...students,
    student_faces: {
      'siswa-a': { npsn: 'A', studentId: 'siswa-a', consentGiven: true },
    },
    class_books: { 'buku-a': { npsn: 'A', judul: 'Kas' } },
  })
  const listed = await call(db, supervisor, { action: 'list', collection: 'students' })
  assert.equal(listed.status, 200)
  assert.deepEqual(listed.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-c', 'siswa-dummy'])
  assert.deepEqual(db.log.list.map(item => item.query.npsnIn), [['A', 'C']])
  assert.equal((await call(db, supervisor, { action: 'list', collection: 'students', npsn: 'B' })).status, 403)
  assert.deepEqual((await call(db, supervisor, { action: 'list', collection: 'student_faces' })).json.rows, [])
  assert.deepEqual((await call(db, supervisor, { action: 'list', collection: 'class_books' })).json.rows, [])
  const write = await call(db, supervisor, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'X' },
  }] })
  assert.equal(write.status, 403)
})

test('supervisor schools by kecamatan are not expanded by worker auth', () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', kecamatan: 'Bae',
    binaanNpsn: ['C'], excludedBinaanNpsn: [],
  }
  assert.deepEqual(toPrincipal('pengawas', profile).schools, ['A', 'C'])
})

test('desired supervisor scope includes every school in the same kecamatan', async () => {
  const profile = {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', kecamatan: 'Bae',
    binaanNpsn: ['C'], excludedBinaanNpsn: ['D'],
  }
  const principal = toPrincipal('pengawas', profile)
  const expanded = expandSupervisorSchools(principal, profile, [
    { npsn: 'A', kecamatan: 'Bae' },
    { npsn: 'B', kecamatan: ' Bae ' },
    { npsn: 'C', kecamatan: 'Jati' },
    { npsn: 'D', kecamatan: 'Bae' },
    { npsn: 'E', kecamatan: 'Jati' },
  ])
  assert.deepEqual(expanded.schools.sort(), ['A', 'B', 'C'])
  const db = memory(students)
  const listed = await call(db, expanded, { action: 'list', collection: 'students' })
  assert.equal(listed.status, 200)
  assert.deepEqual(listed.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-b', 'siswa-c', 'siswa-dummy'])
})

test('face writes require matching student id and consent; reads hide records without consent', async () => {
  const db = memory({
    students: students.students,
    student_faces: {
      'siswa-a': { npsn: 'A', studentId: 'siswa-a', consentGiven: true, embedding: [0.1] },
      'siswa-a5': { npsn: 'A', studentId: 'siswa-a5', consentGiven: false, embedding: [0.2] },
    },
  })
  const listed = await call(db, teacherA, { action: 'list', collection: 'student_faces' })
  assert.deepEqual(listed.json.rows.map(row => row.id), ['siswa-a'])
  const noConsent = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'student_faces', id: 'siswa-a5', op: 'replace',
    data: { npsn: 'A', studentId: 'siswa-a5', consentGiven: false, embedding: [0.3] },
  }] })
  assert.equal(noConsent.status, 403)
  const mismatch = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'student_faces', id: 'wajah-lain', op: 'create',
    data: { npsn: 'A', studentId: 'siswa-a', consentGiven: true, embedding: [0.3] },
  }] })
  assert.equal(mismatch.status, 403)
  const saved = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'student_faces', id: 'siswa-a5', op: 'replace',
    data: { npsn: 'A', studentId: 'siswa-a5', consentGiven: true, embedding: [0.3] },
  }] })
  assert.equal(saved.status, 200)
})

test('teachers read school announcements; only principal writes school-scoped notices', async () => {
  const db = memory({
    announcements: {
      semua: { targetScope: 'all', judul: 'Semua', npsn: '' },
      sekolahA: { targetScope: 'school', targetValue: 'A', npsn: 'A', judul: 'A' },
      sekolahB: { targetScope: 'school', targetValue: 'B', npsn: 'B', judul: 'B' },
      peran: { targetScope: 'role', targetValue: 'Guru Kelas', judul: 'Guru' },
    },
  })
  const listed = await call(db, teacherA, { action: 'list', collection: 'announcements' })
  assert.deepEqual(listed.json.rows.map(row => row.id).sort(), ['peran', 'sekolahA', 'semua'])
  assert.equal(db.log.list[0].query.npsn, undefined)
  const teacherWrite = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'announcements', id: 'baru', op: 'create', data: { judul: 'X', npsn: 'A' },
  }] })
  assert.equal(teacherWrite.status, 403)
  const principalWrite = await call(db, principalA, { action: 'commit', changes: [{
    collection: 'announcements', id: 'ks', op: 'create',
    data: { judul: 'KS', npsn: 'A', targetScope: 'all', targetValue: '' },
  }] })
  assert.equal(principalWrite.status, 200)
  assert.equal(db.snapshot('announcements').ks.targetScope, 'school')
  assert.equal(db.snapshot('announcements').ks.targetValue, 'A')
})

test('messages stay school-scoped; teachers may create own notes and cannot reply or edit', async () => {
  const db = memory({
    admin_messages: {
      'pesan-a': { npsn: 'A', uid: 'guru-a', pesan: 'Halo', createdBy: 'guru-a' },
      'pesan-b': { npsn: 'B', uid: 'guru-b', pesan: 'Rahasia', createdBy: 'guru-b' },
    },
  })
  const listed = await call(db, teacherA, { action: 'list', collection: 'admin_messages' })
  assert.deepEqual(listed.json.rows.map(row => row.id), ['pesan-a'])
  assert.equal((await call(db, teacherA, { action: 'list', collection: 'admin_messages', npsn: 'B' })).status, 403)
  const created = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'admin_messages', id: 'baru', op: 'create',
    data: { npsn: 'A', pesan: 'Tolong', judul: 'Bantuan' },
  }] })
  assert.equal(created.status, 200)
  assert.equal(db.snapshot('admin_messages').baru.uid, 'guru-a')
  const reply = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'admin_messages', id: 'balas', op: 'create',
    data: { npsn: 'A', pesan: 'X', balasan: 'tidak boleh' },
  }] })
  assert.equal(reply.status, 403)
  const spoof = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'admin_messages', id: 'palsu', op: 'create',
    data: { npsn: 'A', pesan: 'X', uid: 'guru-b' },
  }] })
  assert.equal(spoof.status, 403)
  const edit = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'admin_messages', id: 'pesan-a', op: 'update', data: { pesan: 'Ubah' },
  }] })
  assert.equal(edit.status, 403)
  const adminReply = await call(db, admin, { action: 'commit', changes: [{
    collection: 'admin_messages', id: 'pesan-a', op: 'update', data: { balasan: 'Siap' },
  }] })
  assert.equal(adminReply.status, 200)
})

test('registration creates a pending profile, strips extra fields and rejects Super Admin claims', async () => {
  const db = memory()
  const created = await call(db, pending, { action: 'commit', changes: [{
    collection: 'users', id: 'baru', op: 'replace',
    data: {
      nama: 'Pendaftar', role: 'Guru Kelas', requestedRole: 'Guru Kelas',
      approvalStatus: 'pending', npsn: 'A', email: 'baru@example.test',
      geminiModel: 'x', binaanNpsn: ['B'], excludedBinaanNpsn: ['A'],
      approvedBy: 'self', legacyUsername: 'lama',
    },
  }] })
  assert.equal(created.status, 200)
  const saved = db.snapshot('users').baru
  assert.equal(saved.approvalStatus, 'pending')
  assert.deepEqual(saved.binaanNpsn, [])
  assert.equal('approvedBy' in saved, false)
  assert.equal('legacyUsername' in saved, false)
  const claim = await call(db, pending, { action: 'commit', changes: [{
    collection: 'users', id: 'baru', op: 'replace',
    data: {
      nama: 'Pendaftar', role: 'Super Admin', requestedRole: 'Super Admin',
      approvalStatus: 'pending', npsn: 'A',
    },
  }] })
  assert.equal(claim.status, 403)
  const other = await call(db, pending, { action: 'commit', changes: [{
    collection: 'users', id: 'orang-lain', op: 'replace',
    data: { role: 'Guru Kelas', requestedRole: 'Guru Kelas', approvalStatus: 'pending' },
  }] })
  assert.equal(other.status, 403)
})

test('bootstrap is readable, not writable, and empty school id cannot open school data', async () => {
  const db = memory(students)
  const bootstrap = { id: 'bootstrap', version: 'v0', data: { superAdminUid: 'root', superAdminEmail: 'root@example.test' } }
  const read = await call(db, pending, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, bootstrap)
  assert.deepEqual(read.json.rows, [{ id: 'bootstrap', data: { superAdminUid: 'root' } }])
  const teacherRead = await call(db, teacherA, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, bootstrap)
  assert.deepEqual(teacherRead.json.rows, [{ id: 'bootstrap', data: { superAdminUid: 'root' } }])
  const adminRead = await call(db, admin, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, bootstrap)
  assert.deepEqual(adminRead.json.rows, [{ id: 'bootstrap', data: { superAdminUid: 'root', superAdminEmail: 'root@example.test' } }])
  const write = await call(db, pending, { action: 'commit', changes: [{
    collection: 'system_config', id: 'bootstrap', op: 'create', data: { superAdminUid: 'baru' },
  }] })
  assert.equal(write.status, 403)
  const adminWrite = await call(db, admin, { action: 'commit', changes: [{
    collection: 'system_config', id: 'bootstrap', op: 'update', data: { superAdminUid: 'lain' },
  }] })
  assert.equal(adminWrite.status, 403)
  const empty = { ...teacherA, npsn: '', schools: [] }
  assert.equal((await call(db, empty, { action: 'list', collection: 'students' })).status, 403)
  assert.equal((await call(db, empty, { action: 'commit', changes: [{
    collection: 'students', id: 'x', op: 'create', data: { npsn: 'A', nama: 'X' },
  }] })).status, 403)
})

test('role change on the next principal immediately changes allowed schools', async () => {
  const db = memory(students)
  const asTeacher = toPrincipal('guru-a', { approvalStatus: 'approved', role: 'Guru Kelas', npsn: 'A' })
  assert.equal((await call(db, asTeacher, { action: 'list', collection: 'students', npsn: 'B' })).status, 403)
  const asSupervisor = toPrincipal('guru-a', {
    approvalStatus: 'approved', role: 'Pengawas', npsn: 'A', binaanNpsn: ['B'],
  })
  const listed = await call(db, asSupervisor, { action: 'list', collection: 'students', npsn: 'B' })
  assert.equal(listed.status, 200)
  assert.deepEqual(listed.json.rows.map(row => row.id), ['siswa-b'])
})

test('admin dummy batch stays isolated and npsn lists keep dummy, order and limit', async () => {
  const db = memory(students)
  const dummy = await call(db, admin, { action: 'list', collection: 'students', dummy: true })
  assert.deepEqual(dummy.json.rows.map(row => row.id), ['siswa-dummy'])
  const scoped = await call(db, admin, {
    action: 'list', collection: 'students', npsn: 'A', dummy: true, order: 'createdAt', dir: 'desc', limit: 10,
  })
  assert.equal(scoped.status, 200)
  assert.deepEqual(db.log.list.at(-1).query, {
    limit: 10, dummy: true, order: 'createdAt', dir: 'desc', npsn: 'A',
  })
  const seeded = await call(db, admin, { action: 'commit', changes: [
    { collection: 'students', id: 'dummy-1', op: 'create', data: { npsn: 'A', nama: 'D1', isDummy: true } },
    { collection: 'students', id: 'dummy-2', op: 'create', data: { npsn: 'B', nama: 'D2', isDummy: true } },
  ] })
  assert.equal(seeded.status, 200)
  const teacherDummy = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'students', id: 'dummy-3', op: 'create', data: { npsn: 'A', nama: 'D3', isDummy: true },
  }] })
  assert.equal(teacherDummy.status, 403)
})

test('authorized principal, mapel and class teachers can write in-scope school rows', async () => {
  const db = memory({
    ...students,
    grades: {
      'nilai-4a-mtk': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'Matematika', nilaiAkhir: 80 },
      'nilai-4a-ipa': { npsn: 'A', kelas: 'Kelas 4A', mapel: 'IPAS', nilaiAkhir: 75 },
    },
    student_faces: {
      'siswa-a': { npsn: 'A', studentId: 'siswa-a', kelas: 'Kelas 4A', consentGiven: true },
    },
  })
  const assignedClass = { ...teacherA, kelasAmpuan: 'Kelas 4A', mataPelajaran: '' }
  const assignedMapel = { ...mapelA, kelasAmpuan: '', mataPelajaran: 'matematika' }
  const listed = await call(db, principalA, { action: 'list', collection: 'students' })
  assert.equal(listed.status, 200)
  assert.equal(listed.json.rows.some(row => row.id === 'siswa-a'), true)
  const principalWrite = await call(db, principalA, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'Siswa KS' },
  }] })
  assert.equal(principalWrite.status, 200)
  assert.equal(db.snapshot('students')['siswa-a'].nama, 'Siswa KS')
  assert.equal(db.snapshot('students')['siswa-b'].nama, 'Siswa B')
  const faces = await call(db, principalA, { action: 'list', collection: 'student_faces' })
  assert.deepEqual(faces.json.rows.map(row => row.id), ['siswa-a'])
  const created = await call(db, assignedClass, { action: 'commit', changes: [{
    collection: 'students', id: 'siswa-baru-4a', op: 'create',
    data: { npsn: 'A', nama: 'Baru 4A', kelas: 'Kelas 4A' },
  }] })
  assert.equal(created.status, 200)
  const mapelWrite = await call(db, assignedMapel, { action: 'commit', changes: [{
    collection: 'grades', id: 'nilai-4a-mtk', op: 'update', data: { nilaiAkhir: 88 },
  }] })
  assert.equal(mapelWrite.status, 200)
  const mapelDenied = await call(db, assignedMapel, { action: 'commit', changes: [{
    collection: 'grades', id: 'nilai-4a-ipa', op: 'update', data: { nilaiAkhir: 10 },
  }] })
  assert.equal(mapelDenied.status, 403)
  assert.deepEqual((await call(db, assignedMapel, { action: 'list', collection: 'grades' })).json.rows.map(row => row.id), ['nilai-4a-mtk'])
})

test('assigned class teachers cannot see faces without a class field', async () => {
  const db = memory({
    student_faces: {
      'siswa-a': { npsn: 'A', studentId: 'siswa-a', kelas: 'Kelas 4A', consentGiven: true },
      'siswa-x': { npsn: 'A', studentId: 'siswa-x', consentGiven: true },
    },
  })
  const assignedClass = { ...teacherA, kelasAmpuan: 'Kelas 4A' }
  const openClass = { ...teacherA, kelasAmpuan: '' }
  assert.deepEqual((await call(db, assignedClass, { action: 'list', collection: 'student_faces' })).json.rows.map(row => row.id), ['siswa-a'])
  assert.deepEqual((await call(db, openClass, { action: 'list', collection: 'student_faces' })).json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-x'])
})

test('supervisor without npsn lists every school in user.schools and stays isolated', async () => {
  const db = memory({
    ...students,
    admin_messages: {
      'pesan-a': { npsn: 'A', uid: 'guru-a', pesan: 'A' },
      'pesan-b': { npsn: 'B', uid: 'guru-b', pesan: 'B' },
      'pesan-c': { npsn: 'C', uid: 'guru-c', pesan: 'C' },
    },
  })
  const noHome = toPrincipal('pengawas', {
    approvalStatus: 'approved', role: 'Pengawas', npsn: '', binaanNpsn: ['A', 'C'],
  })
  assert.equal(noHome.npsn, '')
  assert.deepEqual(noHome.schools.sort(), ['A', 'C'])
  const listed = await call(db, noHome, { action: 'list', collection: 'students' })
  assert.equal(listed.status, 200)
  assert.deepEqual(listed.json.rows.map(row => row.id).sort(), ['siswa-a', 'siswa-a5', 'siswa-c', 'siswa-dummy'])
  assert.deepEqual(db.log.list.map(item => item.query.npsnIn), [['A', 'C']])
  assert.equal((await call(db, noHome, { action: 'list', collection: 'students', npsn: 'B' })).status, 403)
  const messages = await call(db, noHome, { action: 'list', collection: 'admin_messages' })
  assert.deepEqual(messages.json.rows.map(row => row.id).sort(), ['pesan-a', 'pesan-c'])
  const empty = toPrincipal('pengawas', { approvalStatus: 'approved', role: 'Pengawas', npsn: '' })
  const none = await call(db, empty, { action: 'list', collection: 'students' })
  assert.equal(none.status, 200)
  assert.deepEqual(none.json.rows, [])
})

test('supervisor cannot widen kecamatan scope through a self profile update', async () => {
  const db = memory({
    users: {
      pengawas: {
        nama: 'Pengawas', role: 'Pengawas', npsn: 'A', approvalStatus: 'approved',
        kecamatan: 'Bae', kelasAmpuan: '', mataPelajaran: '',
      },
    },
  })
  const widened = await call(db, supervisor, { action: 'commit', changes: [{
    collection: 'users', id: 'pengawas', op: 'update', data: { kecamatan: 'Jati', nama: 'Pengawas' },
  }] })
  assert.equal(widened.status, 403)
  assert.equal(db.snapshot('users').pengawas.kecamatan, 'Bae')
  const saved = await call(db, supervisor, { action: 'commit', changes: [{
    collection: 'users', id: 'pengawas', op: 'update',
    data: { kecamatan: 'Bae', nama: 'Pengawas Baru', npsn: 'A' },
  }] })
  assert.equal(saved.status, 200)
  assert.equal(db.snapshot('users').pengawas.nama, 'Pengawas Baru')
  assert.equal(db.snapshot('users').pengawas.kecamatan, 'Bae')
})

test('dummy batch writes stay inside each school and teacher lists stay isolated', async () => {
  const db = memory(students)
  const seeded = await call(db, admin, { action: 'commit', changes: [
    { collection: 'students', id: 'dummy-1', op: 'create', data: { npsn: 'A', nama: 'D1', isDummy: true } },
    { collection: 'students', id: 'dummy-2', op: 'create', data: { npsn: 'B', nama: 'D2', isDummy: true } },
  ] })
  assert.equal(seeded.status, 200)
  const schoolA = await call(db, teacherA, { action: 'list', collection: 'students' })
  assert.equal(schoolA.json.rows.some(row => row.id === 'dummy-1'), true)
  assert.equal(schoolA.json.rows.some(row => row.id === 'dummy-2'), false)
  const schoolB = await call(db, teacherB, { action: 'list', collection: 'students' })
  assert.equal(schoolB.json.rows.some(row => row.id === 'dummy-2'), true)
  assert.equal(schoolB.json.rows.some(row => row.id === 'dummy-1'), false)
  assert.equal(db.snapshot('students')['siswa-b'].nama, 'Siswa B')
})

test('blocked and missing accounts see bootstrap uid without email; missing bootstrap is empty', async () => {
  const db = memory(students)
  const bootstrap = { id: 'bootstrap', version: 'v0', data: { superAdminUid: 'root', superAdminEmail: 'root@example.test' } }
  for (const user of [blocked, missing, pending]) {
    const read = await call(db, user, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, bootstrap)
    assert.deepEqual(read.json.rows, [{ id: 'bootstrap', data: { superAdminUid: 'root' } }])
    const write = await call(db, user, { action: 'commit', changes: [{
      collection: 'system_config', id: 'bootstrap', op: 'create', data: { superAdminUid: user.uid },
    }] })
    assert.equal(write.status, 403)
  }
  const initial = toPrincipal('root', undefined, bootstrap.data)
  const adminRead = await call(db, initial, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, bootstrap)
  assert.equal(adminRead.json.rows[0].data.superAdminEmail, 'root@example.test')
  const absent = await call(db, pending, { action: 'get', collection: 'system_config', id: 'bootstrap' }, null, null)
  assert.deepEqual(absent.json.rows, [])
  const teacherWrite = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'system_config', id: 'bootstrap', op: 'replace', data: { superAdminUid: 'guru-a' },
  }] })
  assert.equal(teacherWrite.status, 403)
})

test('non-admin commit of three writes is denied; update authorization batches existing documents', async () => {
  const db = memory(students)
  const tooMany = await call(db, teacherA, { action: 'commit', changes: [
    { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: '1' } },
    { collection: 'students', id: 'siswa-a5', op: 'update', data: { nama: '2' } },
    { collection: 'attendance', id: 'h', op: 'update', data: { tanggal: '2026-01-02' } },
  ] })
  assert.equal(tooMany.status, 403)
  db.log.get.length = 0
  db.log.getMany.length = 0
  const two = await call(db, teacherA, { action: 'commit', changes: [
    { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: '1' } },
    { collection: 'students', id: 'siswa-a5', op: 'update', data: { nama: '2' } },
  ] })
  assert.equal(two.status, 200)
  assert.equal(db.log.get.length, 0)
  assert.deepEqual(db.log.getMany, [['students', ['siswa-a', 'siswa-a5']]])
  assert.equal(db.log.commit.length, 1)
  db.log.get.length = 0
  db.log.getMany.length = 0
  const created = await call(db, teacherA, { action: 'commit', changes: [{
    collection: 'students', id: 'tanpa-get', op: 'create', data: { npsn: 'A', nama: 'Baru' },
  }] })
  assert.equal(created.status, 200)
  assert.equal(db.log.get.length, 0)
  assert.equal(db.log.getMany.length, 0)
  db.log.getMany.length = 0
  const adminUpdates = await call(db, admin, { action: 'commit', changes: [
    { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'A1' } },
    { collection: 'students', id: 'siswa-a5', op: 'update', data: { nama: 'A2' } },
    { collection: 'students', id: 'siswa-b', op: 'update', data: { nama: 'B1' } },
  ] })
  assert.equal(adminUpdates.status, 200)
  assert.deepEqual(db.log.getMany, [['students', ['siswa-a', 'siswa-a5', 'siswa-b']]])
})

test('repeated updates of the same document read it once and still enforce school scope', async () => {
  const db = memory(students)
  db.log.get.length = 0
  db.log.getMany.length = 0
  await assert.rejects(schoolData({
    action: 'commit',
    changes: [
      { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'Satu' } },
      { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'Dua' } },
    ],
  }, teacherA, db, null, null), error => error instanceof ConflictError)
  assert.equal(db.log.get.length, 1)
  assert.equal(db.log.getMany.length, 0)
  db.log.get.length = 0
  db.log.getMany.length = 0
  const mixed = await call(db, teacherA, { action: 'commit', changes: [
    { collection: 'students', id: 'siswa-a', op: 'update', data: { nama: 'A' } },
    { collection: 'students', id: 'siswa-b', op: 'update', data: { nama: 'B' } },
  ] })
  assert.equal(mixed.status, 403)
  assert.deepEqual(db.log.getMany, [['students', ['siswa-a', 'siswa-b']]])
  assert.equal(db.snapshot('students')['siswa-b'].nama, 'Siswa B')
})

test('supervisor lists many schools in batches of 30 to stay under Worker subrequests', async () => {
  const seed = { students: {} }
  const schools = []
  for (let index = 0; index < 40; index++) {
    const npsn = 'S' + String(index).padStart(2, '0')
    schools.push(npsn)
    seed.students['siswa-' + npsn] = { npsn, nama: 'Siswa ' + npsn, kelas: 'Kelas 4A' }
  }
  const db = memory(seed)
  const many = { ...supervisor, npsn: schools[0], schools }
  const listed = await call(db, many, { action: 'list', collection: 'students', limit: 1500 })
  assert.equal(listed.status, 200)
  assert.equal(listed.json.rows.length, 40)
  assert.equal(db.log.list.length, 2)
  assert.equal(db.log.list[0].query.npsnIn.length, 30)
  assert.equal(db.log.list[1].query.npsnIn.length, 10)
  assert.equal(listed.json.rows.some(row => row.data.npsn === 'S39'), true)
})

test('admin can authorize 500 updates with one getMany per collection', async () => {
  const seed = { students: {} }
  const changes = []
  for (let index = 0; index < 500; index++) {
    const id = 'baris-' + index
    seed.students[id] = { npsn: 'A', nama: 'Awal' }
    changes.push({ collection: 'students', id, op: 'update', data: { nama: 'Baru' } })
  }
  const db = memory(seed)
  const saved = await call(db, admin, { action: 'commit', changes })
  assert.equal(saved.status, 200)
  assert.equal(db.log.get.length, 0)
  assert.equal(db.log.getMany.length, 1)
  assert.equal(db.log.getMany[0][1].length, 500)
  assert.equal(db.log.commit[0].length, 500)
})
