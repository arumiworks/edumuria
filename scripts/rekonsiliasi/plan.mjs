import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

const identityFields = ['source', 'id', 'school', 'period', 'version']
const secretFields = new Set([
  'accesstoken', 'apikey', 'authorization', 'clientsecret', 'credential', 'credentials',
  'fcmtoken', 'geminiapikey', 'idtoken', 'legacycredential', 'legacypassword',
  'password', 'passwordhash', 'passwordsalt', 'privatekey', 'refreshtoken',
  'sandi', 'secret', 'serviceaccount', 'sessiontoken', 'token',
])

const isObject = value => value !== null && typeof value === 'object' &&
  Object.getPrototypeOf(value) === Object.prototype
const isLabel = value => typeof value === 'string' && value.length <= 512 &&
  value.trim() === value && value.length > 0 && Array.from(value).every(character => character.codePointAt(0) >= 32)
export const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function identityOf(row) {
  if (!isObject(row) || !identityFields.every(field => isLabel(row[field]))) {
    throw new Error('Lingkup atau identitas rekaman belum lengkap.')
  }
  return Object.fromEntries(identityFields.map(field => [field, row[field]]))
}

const keyOf = identity => digest(JSON.stringify(Object.values(identity)))

function copyData(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value) &&
    (!Number.isInteger(value) || (Number.isSafeInteger(value) && !Object.is(value, -0)))) return value
  if (Array.isArray(value)) return Array.from(value, copyData)
  if (!isObject(value)) throw new Error('Jenis nilai sumber belum didukung.')
  return Object.fromEntries(Object.entries(value).map(([key, child]) => {
    if (secretFields.has(key.toLowerCase().replace(/[^a-z]/gu, ''))) {
      throw new Error('Bidang kredensial masih ada pada rekaman.')
    }
    return [key, copyData(child)]
  }))
}

function prepare(row, identity) {
  if (!Object.hasOwn(row, 'data') || Object.hasOwn(row, 'blocked')) {
    throw new Error('Keputusan atau isi rekaman belum lengkap.')
  }
  const sourceRefs = row.refs === undefined ? [] : row.refs
  const sourceFiles = row.files === undefined ? [] : row.files
  if (!Array.isArray(sourceRefs) || !Array.isArray(sourceFiles)) throw new Error('Daftar hubungan atau berkas tidak sah.')
  const refs = Array.from(sourceRefs, ref => {
    const parent = identityOf(ref)
    if (parent.school !== identity.school) throw new Error('Hubungan melintasi sekolah.')
    return keyOf(parent)
  })
  const names = new Set()
  const files = Array.from(sourceFiles, file => {
    if (!isObject(file) || !isLabel(file.name) || !Buffer.isBuffer(file.content) || names.has(file.name)) {
      throw new Error('Isi atau identitas berkas belum lengkap.')
    }
    names.add(file.name)
    const bytes = Buffer.from(file.content)
    const sha256 = digest(bytes)
    if (file.sha256 !== undefined && file.sha256 !== sha256) throw new Error('Isi berkas berubah.')
    return { bytes, metadata: { name: file.name, size: bytes.length, sha256 } }
  })
  return {
    key: keyOf(identity),
    record: { identity, data: copyData(row.data), refs, files: files.map(file => file.metadata) },
    files: files.map(file => file.bytes),
  }
}

// The private manifest must describe one immutable source version per row.
// Target-only rows are preserved. Identical names, IDs in different scopes, and NISNs do not merge rows.
export function planRecords(rows, current = new Map()) {
  const counts = { source: rows.length, same: 0, create: 0, blocked: 0 }
  const candidates = new Map()
  const occurrences = new Map()
  for (const row of rows) {
    try {
      const identity = identityOf(row)
      const key = keyOf(identity)
      occurrences.set(key, (occurrences.get(key) ?? 0) + 1)
      candidates.set(key, prepare(row, identity))
    } catch {
      // The final count includes all source rows, including invalid identities.
    }
  }

  const usable = new Map()
  for (const [key, entry] of candidates) {
    if (occurrences.get(key) > 1 || (current.has(key) && !isDeepStrictEqual(current.get(key), entry.record))) continue
    usable.set(key, entry)
  }

  // A blocked parent also blocks its children. Propagate once per affected edge.
  const dependants = new Map()
  const invalid = []
  for (const [key, { record }] of usable) {
    for (const ref of record.refs) {
      if (occurrences.has(ref) ? !usable.has(ref) : !current.has(ref)) invalid.push(key)
      if (!dependants.has(ref)) dependants.set(ref, [])
      dependants.get(ref).push(key)
    }
  }
  for (let index = 0; index < invalid.length; index++) {
    const key = invalid[index]
    if (usable.delete(key)) {
      for (const child of dependants.get(key) ?? []) invalid.push(child)
    }
  }

  const entries = []
  const matched = []
  for (const [key, entry] of usable) {
    if (current.has(key)) matched.push(entry)
    else entries.push(entry)
  }
  counts.same = matched.length
  counts.create = entries.length
  counts.blocked = counts.source - counts.same - counts.create
  return { counts, entries, matched }
}
