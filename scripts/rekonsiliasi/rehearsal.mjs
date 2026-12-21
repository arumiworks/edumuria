import { isDeepStrictEqual } from 'node:util'
import { digest, planRecords } from './plan.mjs'

const objectKey = (key, index) => `${key}/${index}`

// Isolated test destination. No network clients, production paths, or credential inputs.
export class RehearsalDestination {
  #records = new Map()
  #pending = new Map()
  #objects = new Map()

  readRecords() {
    return structuredClone(this.#records)
  }

  stage(key, record) {
    const stored = this.#records.get(key) ?? this.#pending.get(key)
    if (stored !== undefined && !isDeepStrictEqual(stored, record)) {
      throw new Error('Versi tujuan berubah.')
    }
    this.#pending.set(key, structuredClone(record))
  }

  putObject(key, bytes) {
    const stored = this.#objects.get(key)
    if (stored !== undefined && !stored.equals(bytes)) throw new Error('Isi berkas tujuan berubah.')
    if (stored === undefined) this.#objects.set(key, Buffer.from(bytes))
  }

  readObject(key) {
    const bytes = this.#objects.get(key)
    return bytes === undefined ? undefined : Buffer.from(bytes)
  }

  publish(entries) {
    const publishing = new Set(entries.map(({ key }) => key))
    for (const { key, record } of entries) {
      if (!isDeepStrictEqual(this.#pending.get(key), record)) throw new Error('Rekaman belum siap.')
      const current = this.#records.get(key)
      if (current !== undefined && !isDeepStrictEqual(current, record)) throw new Error('Versi tujuan berubah.')
      if (record.refs.some(ref => !publishing.has(ref) && !this.#records.has(ref))) {
        throw new Error('Induk belum siap.')
      }
      verifyFiles(this, key, record)
    }
    for (const { key, record } of entries) {
      this.#records.set(key, structuredClone(record))
      this.#pending.delete(key)
    }
  }

  restoreTo(target) {
    if (!(target instanceof RehearsalDestination) || target === this || target.#records.size) {
      throw new Error('Tujuan pemulihan harus kosong dan terisolasi.')
    }
    const entries = Array.from(this.readRecords(), ([key, record]) => ({ key, record }))
    verify(this, entries)
    for (const { key, record } of entries) {
      target.stage(key, record)
      for (const index of record.files.keys()) {
        const name = objectKey(key, index)
        target.putObject(name, this.readObject(name))
      }
    }
    target.publish(entries)
    verify(target, entries)
  }
}

function verifyFiles(destination, key, record) {
  for (const [index, expected] of record.files.entries()) {
    const bytes = destination.readObject(objectKey(key, index))
    if (bytes === undefined || bytes.length !== expected.size || digest(bytes) !== expected.sha256) {
      throw new Error('Pembacaan balik isi berkas gagal.')
    }
  }
}

function verify(destination, entries) {
  const current = destination.readRecords()
  for (const { key, record } of entries) {
    if (!isDeepStrictEqual(current.get(key), record) || record.refs.some(ref => !current.has(ref))) {
      throw new Error('Pembacaan balik rekaman atau hubungan gagal.')
    }
    verifyFiles(destination, key, record)
  }
}

export function rehearse(rows, destination = new RehearsalDestination(), { apply = false } = {}) {
  if (!(destination instanceof RehearsalDestination)) throw new Error('Tujuan simulasi harus terisolasi.')
  const plan = planRecords(rows, destination.readRecords())
  for (const { key, record } of plan.matched) verifyFiles(destination, key, record)
  if (!apply || plan.counts.blocked) return { ...plan.counts, written: 0 }

  for (const { key, record, files } of plan.entries) {
    destination.stage(key, record)
    for (const [index, bytes] of files.entries()) destination.putObject(objectKey(key, index), bytes)
    verifyFiles(destination, key, record)
  }
  destination.publish(plan.entries)
  verify(destination, [...plan.matched, ...plan.entries])
  return { ...plan.counts, written: plan.entries.length }
}
