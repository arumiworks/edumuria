import { auth } from './firebase'

// Compatibility layer for the current service modules. Only Hono speaks to Firestore.
export type DocumentData = Record<string, unknown>
export type Unsubscribe = () => void
type List = { collection: string; npsn?: string; dummy?: boolean; order?: string; dir?: string; limit?: number }
type Ref = { collection: string; id: string }
type Change = Ref & { op: 'create' | 'replace' | 'merge' | 'update' | 'delete'; data?: DocumentData }
type Row = { id: string; data: DocumentData }
type Result = { rows: Row[] }
type Snapshot = { docs: ReturnType<typeof snapshot>[]; empty: boolean }
type Single = { exists: () => boolean; data: () => DocumentData }

export const db = { api: '/api/data' } as const
const DATA_CHANNEL = 'edumuria-school-data'
let dataChannel: BroadcastChannel | undefined
export const doc = (_client: typeof db, collection: string, id: string): Ref => ({ collection, id })
export const collection = (_client: typeof db, collection: string): List => ({ collection })
export const limit = (count: number) => ({ limit: count })
export const orderBy = (order: string, dir = 'asc') => ({ order, dir })
export function where(key: string, op: '==', value: string | boolean) {
  if (op === '==' && key === 'npsn' && typeof value === 'string') return { npsn: value }
  if (op === '==' && key === 'isDummy' && value === true) return { dummy: true }
  throw new Error('Filter tidak didukung.')
}
export function query(base: List, ...args: Partial<List>[]): List {
  return Object.assign({}, base, ...args)
}
export const serverTimestamp = () => ({ $serverTime: true })

async function call(payload: object, signal?: AbortSignal): Promise<Result> {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk kembali.')
  const token = await user.getIdToken()
  if (auth?.currentUser !== user) throw new Error('Sesi berganti.')
  const res = await fetch(db.api, {
    method: 'POST', cache: 'no-store', signal, mode: 'same-origin', redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) {
    const error = await res.json().catch(() => null)
    throw new Error(error?.error || 'Permintaan data gagal (' + res.status + ').')
  }
  const result = JSON.parse(await res.text(), (_, v) =>
    v && typeof v === 'object' && typeof v.$timestamp === 'string' && Object.keys(v).length === 1
      ? new Date(v.$timestamp) : v)
  if (auth?.currentUser !== user) throw new Error('Sesi berganti.')
  return result
}

function snapshot(col: string, row: Row) {
  return { id: row.id, ref: doc(db, col, row.id), data: () => row.data }
}

async function readList(q: List, signal?: AbortSignal): Promise<Snapshot> {
  const { rows } = await call({ action: 'list', ...q }, signal)
  return { docs: rows.map(r => snapshot(q.collection, r)), empty: rows.length === 0 }
}
export const getDocs = (q: List) => readList(q)
const refreshers = new Set<(changed: Set<string>) => void>()

function ensureDataChannel() {
  if (dataChannel || typeof BroadcastChannel !== 'function') return
  dataChannel = new BroadcastChannel(DATA_CHANNEL)
  dataChannel.addEventListener('message', (event: MessageEvent) => {
    const collections = event.data?.collections
    if (!Array.isArray(collections)) return
    const changed = new Set(collections.filter((item: unknown) => typeof item === 'string'))
    refreshers.forEach((refresh) => refresh(changed))
  })
}

function closeDataChannelIfIdle() {
  if (refreshers.size > 0 || !dataChannel) return
  dataChannel.close()
  dataChannel = undefined
}

function notifyOtherTabs(changed: Set<string>) {
  ensureDataChannel()
  dataChannel?.postMessage({ collections: [...changed] })
}

// Refresh after writes, on focus and at bounded intervals on visible pages.
export function onSnapshot(q: Ref, next: (snapshot: Single) => void, fail: (e: Error) => void): Unsubscribe
export function onSnapshot(q: List, next: (snapshot: Snapshot) => void, fail: (e: Error) => void): Unsubscribe
export function onSnapshot(q: Ref | List, next: ((s: Single) => void) | ((s: Snapshot) => void), fail: (e: Error) => void) {
  const user = auth?.currentUser
  let controller: AbortController | undefined
  let timer: number | undefined
  let stopped = false
  let last = ''
  const interval = q.collection === 'users' || q.collection === 'attendance' ? 60000 : 300000
  function stale(active: AbortController) {
    return stopped || active.signal.aborted || user !== auth?.currentUser
  }
  async function load() {
    if (stopped) return
    if (user !== auth?.currentUser) {
      controller?.abort()
      return
    }
    clearTimeout(timer)
    controller?.abort()
    const active = controller = new AbortController()
    try {
      if ('id' in q) {
        const { rows } = await call({ action: 'get', ...q }, active.signal)
        if (stale(active)) return
        const stamp = JSON.stringify(rows)
        if (stamp !== last) {
          last = stamp
          ;(next as (s: Single) => void)({ exists: () => !!rows.length, data: () => rows[0]?.data ?? {} })
        }
      } else {
        const result = await readList(q, active.signal)
        if (!stale(active)) (next as (s: Snapshot) => void)(result)
      }
    } catch (e) {
      if (stale(active)) return
      if (e instanceof Error && e.name === 'AbortError') return
      fail(e instanceof Error ? e : new Error('Gagal memuat data.'))
    } finally {
      if (!stale(active) && !document.hidden) timer = window.setTimeout(load, interval)
    }
  }
  const visible = () => { if (!document.hidden) void load(); else clearTimeout(timer) }
  const refresh = (cols: Set<string>) => { if (cols.has(q.collection)) void load() }
  refreshers.add(refresh)
  ensureDataChannel()
  document.addEventListener('visibilitychange', visible)
  window.addEventListener('online', visible)
  void load()
  return () => {
    stopped = true
    clearTimeout(timer)
    controller?.abort()
    refreshers.delete(refresh)
    closeDataChannelIfIdle()
    document.removeEventListener('visibilitychange', visible)
    window.removeEventListener('online', visible)
  }
}

async function write(changes: Change[]) {
  if (!changes.length) return
  await call({ action: 'commit', changes })
  const changed = new Set(changes.map(item => item.collection))
  refreshers.forEach(f => f(changed))
  notifyOtherTabs(changed)
}
export async function addDoc(q: List, data: DocumentData) {
  const ref = doc(db, q.collection, crypto.randomUUID())
  await write([{ ...ref, op: 'create', data }])
  return ref
}
export const setDoc = (ref: Ref, data: DocumentData, options?: {merge?: boolean}) =>
  write([{ ...ref, op: options?.merge ? 'merge' : 'replace', data }])
export const deleteDoc = (ref: Ref) => write([{ ...ref, op: 'delete' }])
export const updateDoc = (ref: Ref, data: DocumentData) => write([{ ...ref, op: 'update', data }])
export function writeBatch(_client: typeof db) {
  const changes: Change[] = []
  return {
    create: (ref: Ref,data: DocumentData) => changes.push({ ...ref, op: 'create', data }),
    update: (ref: Ref,data: DocumentData) => changes.push({ ...ref, op: 'update', data }),
    set: (ref: Ref, data: DocumentData) => changes.push({ ...ref, op: 'replace', data }),
    delete: (ref: Ref) => changes.push({ ...ref, op: 'delete' }),
    commit: () => write(changes),
  }
}
