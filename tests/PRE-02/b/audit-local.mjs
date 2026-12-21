import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

const kinds = ['rpm', 'soal']
const scope = ({ institutionId, academicYear }) => JSON.stringify([institutionId, academicYear])
const identity = ({ parentDocumentId, kind }, id) => JSON.stringify([parentDocumentId, kind, id])
const group = (records, key) => Map.groupBy(records, key)
const count = (records, predicate) => records.filter(predicate).length
const digest = (data) => createHash('sha256').update(data).digest('hex')
const maxPayloadBytes = 32 * 1024 * 1024

function fingerprint(text) {
  // The reader for the legacy module format checks JavaScript code units.
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value = Math.imul(value ^ text.charCodeAt(index), 0x01000193)
  }
  return (value >>> 0).toString(16).padStart(8, '0') + ':' + text.length.toString(36)
}

function objectKey(value) {
  // The snapshot uses POSIX object keys. Reject absolute paths and traversal.
  return typeof value === 'string' && /^modul_konten\/(?:[^/:\\]+\/){3}[^/:\\]+\.bin$/.test(value)
    && !value.split('/').some((part) => part === '.' || part === '..')
}

export function inspectPayload(bytes, metadata, encoding = metadata.encoding, unavailable = []) {
  let text, object
  try {
    const data = encoding.startsWith('gzip')
      ? gunzipSync(bytes, { maxOutputLength: maxPayloadBytes })
      : bytes
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
    object = JSON.parse(text)
  } catch {
    return { state: 'unreadable' }
  }
  if (object?.v !== 1 || !object.record || typeof object.record.id !== 'string') {
    return { state: 'unreadable' }
  }
  const record = object.record
  const scopeConflict = (record.institutionId && record.institutionId !== metadata.institutionId)
    || (record.academicYear && record.academicYear !== metadata.academicYear)
  const sameId = object.kind === metadata.kind && record.id === metadata.itemId
  const hasBody = Boolean(record.content || object.viewHtml)
  const sameDigest = metadata.hash === fingerprint(text)
  const sameTextLength = metadata.size === text.length
  const sameByteLength = metadata.bytes === undefined || metadata.bytes === bytes.length
  return {
    missingIdentity: unavailable.some((item) => item.itemId === record.id && item.kind === object.kind),
    sameId,
    scopeConflict: Boolean(scopeConflict),
    hasBody,
    sameDigest,
    sameTextLength,
    sameByteLength,
    state: sameId && !scopeConflict && hasBody && sameDigest && sameTextLength && sameByteLength
      ? 'verified' : 'different',
  }
}

function walk(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const child = join(dir, entry.name)
    if (entry.isDirectory()) return walk(child)
    return entry.isFile() ? [child] : []
  })
}

function boundedFile(path) {
  if (statSync(path).size > maxPayloadBytes) throw Error('Payload too large')
  return readFileSync(path)
}

export function inspectBackup(root, missing) {
  const canonicalRoot = realpathSync(root)
  const counts = { checked: missing.length, absent: 0, verified: 0, different: 0, unreadable: 0 }
  for (const item of missing) {
    try {
      if (!objectKey(item.storagePath)) {
        counts.unreadable += 1
        continue
      }
      const path = join(canonicalRoot, item.storagePath)
      if (!existsSync(path)) {
        counts.absent += 1
        continue
      }
      if (relative(canonicalRoot, realpathSync(path)).replaceAll('\\', '/') !== item.storagePath) {
        counts.unreadable += 1
        continue
      }
      const result = inspectPayload(boundedFile(path), item)
      counts[result.state] += 1
    } catch {
      counts.unreadable += 1
    }
  }
  return counts
}

function inspectFiles(metadata, root, supplemental) {
  const listed = walk(join(root, 'modul_konten')).filter((path) => path.endsWith('.bin'))
  const keys = new Set(listed.map((path) => relative(root, path).replaceAll('\\', '/')))
  const referred = new Set(metadata.map((item) => item.storagePath).filter(objectKey))
  const unavailable = metadata.filter((item) => objectKey(item.storagePath) && !keys.has(item.storagePath))
  const outcomes = []
  const differences = []
  let otherPayloadId = 0
  for (const item of metadata) {
    let state
    const inline = !item.storagePath && typeof item.data === 'string'
    if (inline || keys.has(item.storagePath)) {
      try {
        const bytes = inline ? Buffer.from(item.data, 'base64') : boundedFile(join(root, item.storagePath))
        const check = inspectPayload(bytes, item, item.encoding, unavailable)
        state = check.state
        if (state === 'different' && check.sameId && check.hasBody && check.scopeConflict) {
          state = 'scopeConflict'
        }
        if (state === 'different' || state === 'scopeConflict') differences.push(check)
        if (check.missingIdentity) otherPayloadId += 1
      } catch {
        state = 'unreadable'
      }
    } else {
      state = objectKey(item.storagePath) ? 'absent' : 'missingLocator'
    }
    outcomes.push({ kind: item.kind, inline, state })
  }
  const candidates = [
    ...readdirSync(supplemental, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.bin'))
      .map((entry) => join(supplemental, entry.name)),
    ...walk(join(supplemental, 'storage')).filter((path) => path.endsWith('.bin')),
    ...walk(join(supplemental, 'sample_out')).filter((path) => path.endsWith('.json')),
  ]
  let supplementalIdentity = 0
  let supplementalVerified = 0
  let supplementalUnreadable = 0
  for (const path of candidates) {
    try {
      const bytes = boundedFile(path)
      const encoding = bytes[0] === 31 && bytes[1] === 139 ? 'gzip' : 'json'
      for (const item of unavailable) {
        const check = inspectPayload(bytes, item, encoding)
        supplementalIdentity += Number(check.sameId === true)
        supplementalVerified += Number(check.state === 'verified')
        supplementalUnreadable += Number(check.state === 'unreadable')
      }
    } catch {
      supplementalUnreadable += 1
    }
  }
  return {
    unavailable,
    counts: {
      physical: listed.length,
      unreferencedPhysical: count([...keys], (key) => !referred.has(key)),
      uniqueStoragePaths: referred.size,
      outcomes: Object.fromEntries(kinds.map((kind) => [kind, Object.fromEntries(
        ['verified', 'different', 'scopeConflict', 'unreadable', 'absent', 'missingLocator'].map((state) => [
          state, count(outcomes, (row) => row.kind === kind && row.state === state),
        ]),
      )])),
      inline: count(outcomes, (row) => row.inline),
      inlineVerified: count(outcomes, (row) => row.inline && row.state === 'verified'),
      differences: {
        identity: count(differences, (row) => !row.sameId),
        scope: count(differences, (row) => row.scopeConflict),
        noBody: count(differences, (row) => !row.hasBody),
        digest: count(differences, (row) => !row.sameDigest),
        textLength: count(differences, (row) => !row.sameTextLength),
        byteLength: count(differences, (row) => !row.sameByteLength),
      },
      otherPayloadId,
      supplementalCandidates: candidates.length,
      supplementalIdentity,
      supplementalVerified,
      supplementalUnreadable,
    },
  }
}

function timeline(parents) {
  return parents.flatMap((parent) => kinds.flatMap((kind) => {
    const field = kind === 'rpm' ? 'riwayatModulTerhapus' : 'riwayatSoalTerhapus'
    return (parent[field] ?? []).map((event) => ({
      ...event,
      kind,
      parentDocumentId: parent._id,
      institutionId: parent.institutionId,
      academicYear: parent.academicYear,
    }))
  }))
}

function inspectIndexes(metadata, shards, parents, tombstones, unavailable) {
  const classById = new Map(parents.map((parent) => [parent._id, parent]))
  const metadataById = group(metadata, (item) => item.itemId)
  const metadataByIdentity = group(metadata, (item) => identity(item, item.itemId))
  const tombstoneById = group(tombstones, (item) => item.id)
  const tombstoneByIdentity = group(tombstones, (item) => identity(item, item.id))
  const entries = shards.flatMap(({ items, ...shard }) => items.map((item) => ({ item, shard })))
  const indexesByIdentity = group(entries, ({ item, shard }) => identity(shard, item.id))
  const unmatched = []
  let match = 0
  let sameScope = 0
  let parentScopeMatches = 0
  let missingParent = 0
  let manifestMatches = 0
  let newerIndexTimestamp = 0
  let olderIndexTimestamp = 0
  let sameIndexTimestamp = 0
  let unresolvedTimestamp = 0
  const timestamp = (value) => typeof value === 'number' ? value : Date.parse(value)
  for (const { item, shard } of entries) {
    const parent = classById.get(shard.parentDocumentId)
    parentScopeMatches += Number(parent && scope(parent) === scope(shard) || false)
    missingParent += Number(!parent)
    manifestMatches += Number(parent?.moduleIndex?.[shard.kind]?.loc?.[item.id] === shard.key)
    const candidates = metadataByIdentity.get(identity(shard, item.id)) ?? []
    const scoped = candidates.filter((entry) => scope(entry) === scope(shard))
    if (candidates.length) {
      match += 1
      sameScope += Number(scoped.length === 1)
      const delta = timestamp(item.updatedAt) - timestamp(scoped[0]?.updatedAt)
      newerIndexTimestamp += Number(delta > 0)
      olderIndexTimestamp += Number(delta < 0)
      sameIndexTimestamp += Number(delta === 0)
      unresolvedTimestamp += Number(!Number.isFinite(delta))
    } else {
      unmatched.push({ item, shard })
    }
  }
  const absentId = unmatched.filter(({ item }) => !metadataById.has(item.id))
  const missingLegacy = parents.flatMap((parent) => kinds.flatMap((kind) => {
    const field = kind === 'rpm' ? 'riwayatModul' : 'riwayatSoal'
    return (parent[field] ?? []).filter((entry) => unavailable.some((missing) => missing.itemId === entry.id))
  }))
  const fullMatches = (records, map) => count(records, (item) =>
    (map.get(identity(item, item.id)) ?? []).some((entry) => scope(entry) === scope(item)),
  )
  return {
    shards: shards.length,
    itemCount: entries.length,
    shardCountConflicts: count(shards, (shard) => shard.count !== shard.items.length),
    indexesExtraDuplicates: entries.length - indexesByIdentity.size,
    duplicateMetadataIdentities: metadata.length - metadataByIdentity.size,
    invalidItemIds: count(entries, ({ item }) => typeof item.id !== 'string' || !item.id),
    match, sameScope, parentScopeMatches, missingParent, manifestMatches,
    newerIndexTimestamp, olderIndexTimestamp, sameIndexTimestamp, unresolvedTimestamp,
    unmatched: unmatched.length,
    absentIdEntries: absentId.length,
    absentIds: new Set(absentId.map(({ item }) => item.id)).size,
    absentIdWithTombstoneId: new Set(absentId.filter(({ item }) => tombstoneById.has(item.id))
      .map(({ item }) => item.id)).size,
    unmatchedScopedTombstone: fullMatches(unmatched.map(({ item, shard }) => ({ ...shard, id: item.id })), tombstoneByIdentity),
    otherParentSameScopeAndKind: count(unmatched, ({ item, shard }) => metadataById.get(item.id)
      ?.some((entry) => scope(entry) === scope(shard) && entry.kind === shard.kind)),
    sameIdWithoutSameScopeAndKind: count(unmatched, ({ item, shard }) => metadataById.has(item.id)
      && !metadataById.get(item.id).some((entry) => scope(entry) === scope(shard) && entry.kind === shard.kind)),
    explicitDraft: count(unmatched, ({ item }) => ['draft', 'draf'].includes(item.status)),
    missingLegacyId: missingLegacy.length,
    missingLegacyWithBody: count(missingLegacy, (item) => item.content || item.viewHtml),
    missingShardId: count(entries, ({ item }) => unavailable.some((missing) => missing.itemId === item.id)),
    missingShardWithBody: count(entries, ({ item }) => (item.content || item.viewHtml)
      && unavailable.some((missing) => missing.itemId === item.id)),
    metadataWithoutIndex: count(metadata, (item) => !indexesByIdentity.has(identity(item, item.itemId))),
    tombstoneMetadata: count(tombstones, (item) =>
      (metadataByIdentity.get(identity(item, item.id)) ?? []).some((entry) => scope(entry) === scope(item))),
    tombstoneIndexed: count(tombstones, (item) =>
      (indexesByIdentity.get(identity(item, item.id)) ?? []).some(({ shard }) => scope(shard) === scope(item))),
  }
}

function inspectApprovals(approvals) {
  const approved = approvals.filter((row) => row.status === 'disahkan')
  return {
    rows: approvals.length,
    unique: new Set(approvals.map((row) => row._id)).size,
    sameDocKey: count(approvals, (row) => row._id === row.docKey),
    approved: approved.length,
    submitted: count(approvals, (row) => row.status === 'diajukan'),
    withdrawn: count(approvals, (row) => row.status === 'ditarik'),
    teacherSigned: count(approvals, (row) => row.status === 'ditandatangani'),
    versioned: count(approvals, (row) => Number.isInteger(row.versi) && row.versi > 0),
    revised: count(approvals, (row) => row.versi > 1),
    approvedWithSameHash: count(approved, (row) => row.hashDisahkan && row.hashDisahkan === row.hashDiajukan),
    approvedWithSameSubmission: count(approved, (row) =>
      row.pengajuanIdDisahkan && row.pengajuanIdDisahkan === row.pengajuanId),
    withFileLocator: count(approvals, (row) => row.storagePath || row.filePath || row.downloadUrl),
  }
}

function audit(root, supplemental, backupRoot) {
  const duplicateExports = {}
  function read(name) {
    const content = readFileSync(join(root, 'firestore', name + '.json'))
    const other = join(supplemental, 'firestore', name + '.json')
    duplicateExports[name] = existsSync(other) && digest(content) === digest(readFileSync(other))
    return JSON.parse(content)
  }
  const metadata = read('modul_konten')
  const files = inspectFiles(metadata, root, supplemental)
  const parents = read('kelas_admin')
  const tombstones = timeline(parents)
  const indexes = inspectIndexes(metadata, read('kelas_admin_index'), parents, tombstones, files.unavailable)
  const approvals = inspectApprovals(read('pengesahan_dokumen'))
  const hasMissingId = (text) => files.unavailable.some((item) => text.includes(item.itemId))
  const sections = read('kelas_admin_sections')
  const matchingSections = sections.filter((row) => hasMissingId(JSON.stringify(row)))
  const csv = readFileSync(join(root, 'modul_konten_index.csv'), 'utf8')
  const supplementalHtml = walk(join(supplemental, 'sample_out')).filter((path) => path.endsWith('.html'))
  return {
    metadata: metadata.length,
    uniqueMetadataIds: new Set(metadata.map((item) => item._id)).size,
    metadataMissingIdAlsoPresent: count(files.unavailable, (item) =>
      metadata.some((entry) => entry !== item && entry.itemId === item.itemId)),
    files: files.counts,
    authorizedBackup: backupRoot === undefined ? null : inspectBackup(backupRoot, files.unavailable),
    indexes,
    tombstones: Object.fromEntries(kinds.map((kind) => {
      const records = tombstones.filter((row) => row.kind === kind)
      return [kind, {
        rows: records.length,
        uniqueScopedIds: new Set(records.map((row) => identity(row, row.id))).size,
        completeActorAndDate: count(records, (row) => row.deletedBy && row.deletedAt),
        explicitContentVersion: count(records, (row) => row.version || row.versi || row.hash),
      }]
    })),
    approvals,
    missingIdTextReferences: {
      parents: count(parents, (row) => hasMissingId(JSON.stringify(row))),
      sections: matchingSections.length,
      inventory: Number(hasMissingId(csv)),
      supplementalHtml: count(supplementalHtml, (path) => hasMissingId(boundedFile(path).toString('utf8'))),
    },
    duplicateExports,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    if (![4, 5].includes(process.argv.length)) throw Error('Wrong argument count')
    console.log(JSON.stringify(audit(process.argv[2], process.argv[3], process.argv[4]), null, 2))
  } catch {
    // Errors from parsers and the filesystem can contain private data or paths.
    console.error('Audit gagal. Pastikan dua folder data lokal tersedia dan salinan dapat dibaca.')
    process.exitCode = 1
  }
}
