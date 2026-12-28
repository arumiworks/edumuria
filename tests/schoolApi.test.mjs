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
  const documentListeners = new Map()
  const windowListeners = new Map()
  globalThis.__schoolApiDocumentListeners = documentListeners
  globalThis.__schoolApiWindowListeners = windowListeners
  globalThis.document = {
    hidden: false,
    addEventListener(type, fn) {
      documentListeners.set(type, fn)
    },
    removeEventListener(type) {
      documentListeners.delete(type)
    },
  }
  globalThis.window = {
    setTimeout,
    clearTimeout,
    addEventListener(type, fn) {
      windowListeners.set(type, fn)
    },
    removeEventListener(type) {
      windowListeners.delete(type)
    },
  }
}

installDom()

const {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} = await import('../src/lib/schoolApi.ts')

function teacher(uid = 'guru-a') {
  return {
    uid,
    async getIdToken() {
      return `token-${uid}`
    },
  }
}

function jsonOk(rows) {
  return new Response(JSON.stringify({ rows }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('schoolApi shapes list requests for the Hono data route', async (t) => {
  auth.currentUser = teacher()
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    jsonOk([{ id: 'siswa-1', data: { nama: 'Siti Contoh', npsn: '20100001' } }]),
  )
  const snap = await getDocs(
    query(collection(db, 'students'), where('npsn', '==', '20100001'), limit(25)),
  )
  assert.equal(snap.empty, false)
  assert.equal(snap.docs[0].id, 'siswa-1')
  assert.equal(snap.docs[0].data().nama, 'Siti Contoh')
  const [url, init] = mock.mock.calls[0].arguments
  assert.equal(url, '/api/data')
  assert.equal(init.method, 'POST')
  assert.equal(init.cache, 'no-store')
  assert.equal(init.headers.Authorization, 'Bearer token-guru-a')
  assert.deepEqual(JSON.parse(init.body), {
    action: 'list',
    collection: 'students',
    npsn: '20100001',
    limit: 25,
  })
})

test('failed commit throws and does not look like a successful save', async (t) => {
  auth.currentUser = teacher()
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: 'Penyimpanan ditolak.' }, { status: 403 }),
  )
  await assert.rejects(
    () => setDoc(doc(db, 'students', 'siswa-1'), { nama: 'Siti Contoh', npsn: '20100001' }),
    /Penyimpanan ditolak/,
  )
  await assert.rejects(() => addDoc(collection(db, 'journals'), { materi: 'Pecahan' }))
  await assert.rejects(() => deleteDoc(doc(db, 'students', 'siswa-1')))
})

test('onSnapshot ignores a stale list after unsubscribe, as after a school switch', async (t) => {
  auth.currentUser = teacher()
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    await gate
    if (init.signal?.aborted) {
      const error = new Error('The operation was aborted.')
      error.name = 'AbortError'
      throw error
    }
    return jsonOk([{ id: 'lama', data: { npsn: '20100001', nama: 'Data Sekolah A' } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs.map((item) => item.id)),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  stop()
  release()
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(seen, [])
})

test('onSnapshot drops a late response after the signed-in account changes', async (t) => {
  auth.currentUser = teacher('guru-a')
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  t.mock.method(globalThis, 'fetch', async () => {
    await gate
    return jsonOk([{ id: 'milik-a', data: { npsn: '20100001', nama: 'Akun A' } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs.map((item) => item.data().nama)),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  auth.currentUser = teacher('guru-b')
  release()
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, [])
})

test('missing session rejects data calls before fetch', async (t) => {
  auth.currentUser = null
  const mock = t.mock.method(globalThis, 'fetch', async () => jsonOk([]))
  await assert.rejects(
    () => getDocs(query(collection(db, 'students'), where('npsn', '==', '20100001'))),
    /Silakan masuk kembali/,
  )
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs.length),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Silakan masuk kembali.'])
  assert.equal(mock.mock.callCount(), 0)
})

test('network failure surfaces an error and does not invent rows', async (t) => {
  auth.currentUser = teacher()
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch')
  })
  await assert.rejects(
    () => getDocs(query(collection(db, 'students'), where('npsn', '==', '20100001'))),
    /Failed to fetch/,
  )
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs.map((item) => item.id)),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Failed to fetch'])
})

test('successful save refreshes the active listener', async (t) => {
  auth.currentUser = teacher()
  let listCalls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    if (body.action === 'commit') {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    listCalls += 1
    const nama = listCalls === 1 ? 'Sebelum' : 'Sesudah'
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs[0]?.data().nama),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  await setDoc(doc(db, 'students', 'siswa-1'), { nama: 'Sesudah', npsn: '20100001' })
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Sebelum', 'Sesudah'])
  assert.equal(listCalls, 2)
})

test('two concurrent listeners both receive synthetic rows and refresh after save', async (t) => {
  auth.currentUser = teacher()
  const lists = { students: 0, attendance: 0 }
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    if (body.action === 'commit') {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    lists[body.collection] = (lists[body.collection] ?? 0) + 1
    if (body.collection === 'attendance') {
      return jsonOk([{ id: 'hari-1', data: { npsn: '20100001', kelas: '1A' } }])
    }
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama: 'Siti Contoh' } }])
  })
  const studentsSeen = []
  const attendanceSeen = []
  const stopStudents = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => studentsSeen.push(snap.docs[0]?.id),
    (error) => studentsSeen.push(error.message),
  )
  const stopAttendance = onSnapshot(
    query(collection(db, 'attendance'), where('npsn', '==', '20100001')),
    (snap) => attendanceSeen.push(snap.docs[0]?.id),
    (error) => attendanceSeen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  await setDoc(doc(db, 'students', 'siswa-1'), { nama: 'Siti Contoh', npsn: '20100001' })
  await new Promise((resolve) => setTimeout(resolve, 20))
  stopStudents()
  stopAttendance()
  assert.deepEqual(studentsSeen, ['siswa-1', 'siswa-1'])
  assert.deepEqual(attendanceSeen, ['hari-1'])
  assert.equal(lists.students, 2)
  assert.equal(lists.attendance, 1)
})

test('school switch aborts the previous list request', async (t) => {
  auth.currentUser = teacher()
  const signals = []
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    signals.push(init.signal)
    await gate
    if (init.signal?.aborted) {
      const error = new Error('The operation was aborted.')
      error.name = 'AbortError'
      throw error
    }
    const body = JSON.parse(init.body)
    return jsonOk([{ id: body.npsn, data: { npsn: body.npsn } }])
  })
  const seen = []
  const stopA = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs.map((item) => item.id)),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  stopA()
  const stopB = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100002')),
    (snap) => seen.push(snap.docs.map((item) => item.id)),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(signals[0]?.aborted, true)
  release()
  await new Promise((resolve) => setTimeout(resolve, 20))
  stopB()
  assert.deepEqual(seen, [['20100002']])
})

test('online event reloads the active listener after a network drop', async (t) => {
  auth.currentUser = teacher()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    if (calls === 1) throw new TypeError('Failed to fetch')
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama: 'Pulih' } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs[0]?.data().nama),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  const online = globalThis.__schoolApiWindowListeners.get('online')
  assert.equal(typeof online, 'function')
  online()
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Failed to fetch', 'Pulih'])
})

test('failed save does not refresh the active listener', async (t) => {
  auth.currentUser = teacher()
  let listCalls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    if (body.action === 'commit') {
      return Response.json({ error: 'Penyimpanan ditolak.' }, { status: 403 })
    }
    listCalls += 1
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama: 'Sebelum' } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs[0]?.data().nama),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  await assert.rejects(
    () => setDoc(doc(db, 'students', 'siswa-1'), { nama: 'Sesudah', npsn: '20100001' }),
    /Penyimpanan ditolak/,
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Sebelum'])
  assert.equal(listCalls, 1)
})

test('visible tab reloads the listener after a permission change', async (t) => {
  auth.currentUser = teacher()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1
    if (calls === 1) {
      return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama: 'Diizinkan' } }])
    }
    return Response.json({ error: 'Akses sekolah ditolak.' }, { status: 403 })
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs[0]?.data().nama),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  const visible = globalThis.__schoolApiDocumentListeners.get('visibilitychange')
  assert.equal(typeof visible, 'function')
  visible()
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['Diizinkan', 'Akses sekolah ditolak.'])
})

test('two listeners on the same collection both refresh after a synthetic save', async (t) => {
  auth.currentUser = teacher()
  let listCalls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    if (body.action === 'commit') {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    listCalls += 1
    const nama = listCalls <= 2 ? 'Sesi awal' : 'Sesi baru'
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama } }])
  })
  const first = []
  const second = []
  const stopFirst = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => first.push(snap.docs[0]?.data().nama),
    (error) => first.push(error.message),
  )
  const stopSecond = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => second.push(snap.docs[0]?.data().nama),
    (error) => second.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  await setDoc(doc(db, 'students', 'siswa-1'), { nama: 'Sesi baru', npsn: '20100001' })
  await new Promise((resolve) => setTimeout(resolve, 20))
  stopFirst()
  stopSecond()
  assert.deepEqual(first, ['Sesi awal', 'Sesi baru'])
  assert.deepEqual(second, ['Sesi awal', 'Sesi baru'])
})

test('another tab message reloads the active synthetic listener', async (t) => {
  auth.currentUser = teacher()
  let listCalls = 0
  t.mock.method(globalThis, 'fetch', async () => {
    listCalls += 1
    const nama = listCalls === 1 ? 'Tab lama' : 'Tab lain'
    return jsonOk([{ id: 'siswa-1', data: { npsn: '20100001', nama } }])
  })
  const seen = []
  const stop = onSnapshot(
    query(collection(db, 'students'), where('npsn', '==', '20100001')),
    (snap) => seen.push(snap.docs[0]?.data().nama),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  const otherTab = new BroadcastChannel('edumuria-school-data')
  otherTab.postMessage({ collections: ['students'] })
  await new Promise((resolve) => setTimeout(resolve, 30))
  otherTab.close()
  stop()
  assert.deepEqual(seen, ['Tab lama', 'Tab lain'])
})

test('getDocs rejects a late response after the signed-in account changes', async (t) => {
  auth.currentUser = teacher('guru-a')
  let release
  const gate = new Promise((resolve) => {
    release = resolve
  })
  t.mock.method(globalThis, 'fetch', async () => {
    await gate
    return jsonOk([{ id: 'milik-a', data: { npsn: '20100001', nama: 'Akun A' } }])
  })
  const pending = getDocs(query(collection(db, 'students'), where('npsn', '==', '20100001')))
  await new Promise((resolve) => setTimeout(resolve, 10))
  auth.currentUser = teacher('guru-b')
  release()
  await assert.rejects(() => pending, /Sesi berganti/)
})

test('users profile snapshot updates when the visible tab reloads', async (t) => {
  auth.currentUser = teacher()
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    const body = JSON.parse(init.body)
    assert.equal(body.action, 'get')
    assert.equal(body.collection, 'users')
    calls += 1
    const approvalStatus = calls === 1 ? 'approved' : 'rejected'
    return jsonOk([{ id: 'guru-a', data: { approvalStatus, role: 'Guru Kelas', npsn: '20100001' } }])
  })
  const seen = []
  const stop = onSnapshot(
    doc(db, 'users', 'guru-a'),
    (snap) => seen.push(snap.data().approvalStatus),
    (error) => seen.push(error.message),
  )
  await new Promise((resolve) => setTimeout(resolve, 20))
  const visible = globalThis.__schoolApiDocumentListeners.get('visibilitychange')
  visible()
  await new Promise((resolve) => setTimeout(resolve, 20))
  stop()
  assert.deepEqual(seen, ['approved', 'rejected'])
})
