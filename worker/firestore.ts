export type RecordData = Record<string, unknown>
export type DbRow = { id: string; data: RecordData; version: string }
export type Change = {
  collection: string
  id: string
  op: 'create' | 'replace' | 'update' | 'merge' | 'delete'
  data?: RecordData
  version?: string
}
type Query = {
  npsn?: string
  npsnIn?: string[]
  dummy?: boolean
  sourceGroup?: string
  parentId?: string
  actorKey?: string
  order?: string
  dir?: 'asc' | 'desc'
  startAfter?: string
  limit: number
}
type Fields = Record<string, Value>
type Value = {
  stringValue?: string
  booleanValue?: boolean
  integerValue?: string
  doubleValue?: number
  nullValue?: null
  timestampValue?: string
  referenceValue?: string
  arrayValue?: { values?: Value[] }
  mapValue?: { fields?: Fields }
}
type Document = { name: string; fields?: Fields; updateTime: string }
type Transform = { fieldPath: string; setToServerValue: 'REQUEST_TIME' }

export class ConflictError extends Error {
  status = 409
}

function segment(id: string) {
  if (typeof id !== 'string' || !id.trim() || /[/\\\p{Cc}]/u.test(id) ||
      id === '.' || id === '..' || /^__.*__$/.test(id) || new TextEncoder().encode(id).length > 1500) {
    throw new TypeError('ID Firestore tidak valid.')
  }
  return id
}

export function normalizeDatabaseId(id: string) {
  const value = id.trim()
  if (!value || value === '(default)' || value.toLowerCase() === 'default') return 'default' // pragma: allowlist secret
  return value
}

function field(name: string) {
  if (!name || /^__.*__$/.test(name)) throw new TypeError('Nama kolom tidak valid.')
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)
    ? name
    : '`' + name.replace(/[\\`]/g, '\\$&') + '`'
}

function readValue(v: Value): unknown {
  if ('nullValue' in v) return null
  if ('stringValue' in v) return v.stringValue
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) {
    const n = Number(v.integerValue)
    if (!Number.isSafeInteger(n)) throw new RangeError('Angka di luar rentang aman.')
    return n
  }
  if ('doubleValue' in v && Number.isFinite(v.doubleValue)) return v.doubleValue
  if (v.timestampValue) return { $timestamp: v.timestampValue }
  if (v.arrayValue) return (v.arrayValue.values ?? []).map(readValue)
  if (v.mapValue) return readFields(v.mapValue.fields)
  throw new TypeError('Nilai Firestore tidak didukung.')
}

function readFields(fields: Fields = {}): RecordData {
  return Object.fromEntries(Object.entries(fields).map(([key, v]) => [key, readValue(v)]))
}

function row(doc: Document): DbRow {
  return { id: doc.name.slice(doc.name.lastIndexOf('/') + 1), data: readFields(doc.fields), version: doc.updateTime }
}

function record(value: unknown): value is RecordData {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}

function write(root: string, change: Change) {
  const { op, data, version } = change
  const name = `${root}/${segment(change.collection)}/${segment(change.id)}`
  if (version !== undefined && (!version || op === 'create')) throw new TypeError('Versi tidak valid.')
  const currentDocument = version ? { updateTime: version }
    : op === 'create' ? { exists: false } : op === 'update' ? { exists: true } : undefined
  if (op === 'delete') return { delete: name, currentDocument }
  if (!record(data) || !['create', 'replace', 'merge', 'update'].includes(op)) {
    throw new TypeError('Perubahan Firestore tidak valid.')
  }
  const updateTransforms: Transform[] = []
  const fieldPaths: string[] = []
  function encode(value: unknown, path: string, inArray: boolean, depth: number): Value {
    if (depth > 20) throw new TypeError('Data Firestore terlalu dalam.')
    if (value === null) return { nullValue: null }
    if (typeof value === 'boolean') return { booleanValue: value }
    if (typeof value === 'string') return { stringValue: value }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Number.isSafeInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
    }
    if (Array.isArray(value)) {
      if (value.some(Array.isArray)) throw new TypeError('Larik bertingkat tidak didukung.')
      return { arrayValue: { values: value.map(v => encode(v, path, true, depth + 1)) } }
    }
    if (record(value)) {
      if (typeof value.$timestamp === 'string' && Object.keys(value).length === 1) {
        return { timestampValue: value.$timestamp }
      }
      if ('$serverTime' in value) throw new TypeError('Waktu server tidak valid di sini.')
      return { mapValue: { fields: encodeFields(value, path, inArray, depth + 1) } }
    }
    throw new TypeError('Nilai bukan data JSON.')
  }
  function encodeFields(input: RecordData, parent: string, inArray: boolean, depth: number): Fields {
    const fields: Fields = Object.create(null)
    for (const [key, value] of Object.entries(input)) {
      const path = (parent ? parent + '.' : '') + field(key)
      if (record(value) && value.$serverTime === true && Object.keys(value).length === 1) {
        if (inArray) throw new TypeError('Waktu server tidak boleh di dalam larik.')
        updateTransforms.push({ fieldPath: path, setToServerValue: 'REQUEST_TIME' })
        continue
      }
      const encoded = encode(value, path, inArray, depth)
      fields[key] = encoded
      // A merge masks leaf paths so attendance for one pupil cannot erase siblings.
      if (!inArray && ((op === 'update' && !parent) ||
          (op === 'merge' && (!encoded.mapValue || !Object.keys(value as RecordData).length)))) {
        fieldPaths.push(path)
      }
    }
    return fields
  }
  const fields = encodeFields(data, '', false, 0)
  return {
    update: { name, fields }, currentDocument,
    updateMask: op === 'merge' || op === 'update' ? { fieldPaths } : undefined,
    updateTransforms: updateTransforms.length ? updateTransforms : undefined,
  }
}

/** Callers must authorize every collection, document and query before using this adapter. */
export function firestore(project: string, database: string, token: string) {
  const root = `projects/${segment(project)}/databases/${segment(normalizeDatabaseId(database))}/documents`
  const url = 'https://firestore.googleapis.com/v1/' + root.split('/').map(encodeURIComponent).join('/')
  const retryable = new Set([429, 500, 502, 503])
  async function call(path: string, body?: unknown) {
    const retryReads = body === undefined || path === ':runQuery' || path === ':batchGet'
    const attempts = retryReads ? 4 : 1
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const response = await fetch(url + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
      })
      if (retryReads && retryable.has(response.status) && attempt < attempts) {
        await response.body?.cancel()
        await new Promise(resolve => setTimeout(resolve, 20 * attempt))
        continue
      }
      if (response.status === 404 && body === undefined) {
        await response.body?.cancel()
        return null
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: { status?: string } } | null
        if (response.status === 409 || response.status === 412 ||
            (path === ':commit' && ['FAILED_PRECONDITION', 'NOT_FOUND', 'ABORTED', 'ALREADY_EXISTS']
              .includes(payload?.error?.status ?? ''))) {
          throw new ConflictError('Data berubah. Muat ulang sebelum menyimpan.')
        }
        throw new Error(`Firestore gagal merespons (${response.status}).`)
      }
      return response.json()
    }
    throw new Error('Firestore gagal merespons.')
  }
  return {
    async get(collection: string, id: string): Promise<DbRow | null> {
      const path = [collection, id].map(part => encodeURIComponent(segment(part))).join('/')
      const doc = await call('/' + path) as Document | null
      return doc ? row(doc) : null
    },
    async getMany(collection: string, ids: string[]): Promise<(DbRow | null)[]> {
      const collectionId = segment(collection)
      if (!Array.isArray(ids)) throw new TypeError('Daftar ID tidak valid.')
      if (!ids.length) return []
      const unique: string[] = []
      const seen = new Set<string>()
      for (const id of ids) {
        const safe = segment(id)
        if (!seen.has(safe)) {
          seen.add(safe)
          unique.push(safe)
        }
      }
      const found = new Map<string, DbRow>()
      const chunkSize = 300
      for (let offset = 0; offset < unique.length; offset += chunkSize) {
        const chunk = unique.slice(offset, offset + chunkSize)
        const payload = await call(':batchGet', {
          documents: chunk.map(id => `${root}/${collectionId}/${id}`),
        })
        if (!Array.isArray(payload)) throw new Error('Firestore gagal merespons.')
        const answered = new Set<string>()
        for (const item of payload as { found?: Document; missing?: string }[]) {
          if (item?.found) {
            const parsed = row(item.found)
            found.set(parsed.id, parsed)
            answered.add(parsed.id)
          } else if (typeof item?.missing === 'string') {
            answered.add(item.missing.slice(item.missing.lastIndexOf('/') + 1))
          }
        }
        for (const id of chunk) {
          if (!answered.has(id)) throw new Error('Firestore gagal merespons.')
        }
      }
      return ids.map(id => found.get(id) ?? null)
    },
    async list(collection: string, query: Query): Promise<DbRow[]> {
      if (!Number.isSafeInteger(query.limit) || query.limit < 1 || query.limit > 1500) {
        throw new RangeError('Batas tidak valid.')
      }
      const collectionId = segment(collection)
      const startAfter = query.startAfter !== undefined ? segment(query.startAfter) : undefined
      const filters = []
      if (query.npsn !== undefined && query.npsnIn !== undefined) {
        throw new TypeError('Filter sekolah tidak valid.')
      }
      if (query.npsn !== undefined) filters.push({ fieldFilter: {
        field: { fieldPath: 'npsn' }, op: 'EQUAL', value: { stringValue: query.npsn },
      } })
      if (query.npsnIn !== undefined) {
        if (!Array.isArray(query.npsnIn) || query.npsnIn.length < 1 || query.npsnIn.length > 30) {
          throw new RangeError('Daftar sekolah tidak valid.')
        }
        const schools = query.npsnIn.map(id => segment(id))
        filters.push({ fieldFilter: {
          field: { fieldPath: 'npsn' }, op: 'IN',
          value: { arrayValue: { values: schools.map(id => ({ stringValue: id })) } },
        } })
      }
      if (query.dummy !== undefined) filters.push({ fieldFilter: {
        field: { fieldPath: 'isDummy' }, op: 'EQUAL', value: { booleanValue: query.dummy },
      } })
      if (query.sourceGroup !== undefined) filters.push({ fieldFilter: {
        field: { fieldPath: 'sourceGroup' }, op: 'EQUAL', value: { stringValue: query.sourceGroup },
      } })
      if (query.parentId !== undefined) filters.push({ fieldFilter: {
        field: { fieldPath: 'parentId' }, op: 'EQUAL', value: { stringValue: query.parentId },
      } })
      if (query.actorKey !== undefined) filters.push({ fieldFilter: {
        field: { fieldPath: 'actorKey' }, op: 'EQUAL', value: { stringValue: query.actorKey },
      } })
      const direction = query.dir === 'desc' ? 'DESCENDING' : 'ASCENDING'
      const orderName = query.order
      const orderPath = orderName === '__name__' ? '__name__' : orderName ? field(orderName) : undefined
      let orderBy: { field: { fieldPath: string }; direction: string }[] | undefined
      if (orderPath) {
        orderBy = [{ field: { fieldPath: orderPath }, direction }]
        if (startAfter && orderPath !== '__name__') {
          orderBy.push({ field: { fieldPath: '__name__' }, direction })
        }
      } else if (startAfter) {
        orderBy = [{ field: { fieldPath: '__name__' }, direction }]
      }
      let startAt: { values: Value[]; before: false } | undefined
      if (startAfter) {
        const referenceValue = `${root}/${collectionId}/${startAfter}`
        if (!orderPath || orderPath === '__name__') {
          startAt = { values: [{ referenceValue }], before: false }
        } else {
          const cursorPath = [collectionId, startAfter].map(encodeURIComponent).join('/')
          const cursorDoc = await call('/' + cursorPath) as Document | null
          const cursorValue = cursorDoc?.fields?.[orderName as string]
          if (!cursorDoc || !cursorValue) throw new TypeError('Kursor tidak valid.')
          startAt = { values: [cursorValue, { referenceValue }], before: false }
        }
      }
      const structuredQuery = {
        from: [{ collectionId }], limit: query.limit,
        where: filters.length > 1 ? { compositeFilter: { op: 'AND', filters } } : filters[0],
        orderBy,
        startAt,
      }
      const rows = await call(':runQuery', { structuredQuery }) as { document?: Document }[]
      return rows.flatMap(r => r.document ? [row(r.document)] : [])
    },
    async commit(changes: Change[]): Promise<void> {
      if (!changes.length) return
      await call(':commit', { writes: changes.map(change => write(root, change)) })
    },
  }
}
