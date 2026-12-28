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
