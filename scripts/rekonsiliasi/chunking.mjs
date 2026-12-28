import { createHash } from 'node:crypto'

export const DEFAULT_MAX_INLINE_BYTES = 180_000
export const DEFAULT_CHUNK_SLICE_CHARS = 150_000

const SECRET_KEY_NAMES = new Set([
  'accesstoken',
  'apikey',
  'authemail',
  'authorization',
  'clientsecret',
  'credential',
  'credentials',
  'fcmtoken',
  'geminiapikey',
  'idtoken',
  'legacycredential',
  'legacypassword',
  'password',
  'passwordhash',
  'passwordsalt',
  'privatekey',
  'refreshtoken',
  'sandi',
  'secret',
  'serviceaccount',
  'sessiontoken',
  'token',
])

export function sha256Hex(input) {
  return createHash('sha256').update(input).digest('hex')
}

export function isSecretFieldName(key) {
  return SECRET_KEY_NAMES.has(String(key).toLowerCase().replace(/[^a-z]/gu, ''))
}

export function sanitizeBusinessData(value) {
  let strippedCount = 0
  const strippedFieldTypes = new Set()

  function clean(node) {
    if (node === null || typeof node === 'boolean' || typeof node === 'string') return node
    if (typeof node === 'number') {
      if (!Number.isFinite(node) || Object.is(node, -0) ||
          (Number.isInteger(node) && !Number.isSafeInteger(node))) {
        throw new Error('Angka sumber berada di luar rentang JSON aman.')
      }
      return node
    }
    if (Array.isArray(node)) return node.map(clean)
    if (node && typeof node === 'object') {
      const out = {}
      for (const [k, v] of Object.entries(node)) {
        if (v === undefined) continue
        if (isSecretFieldName(k)) {
          strippedCount++
          strippedFieldTypes.add(String(k).toLowerCase().replace(/[^a-z]/gu, ''))
          continue
        }
        out[k] = clean(v)
      }
      return out
    }
    throw new Error('Jenis nilai sumber tidak didukung.')
  }

  return {
    cleaned: clean(value),
    strippedCount,
    strippedFieldTypes: [...strippedFieldTypes].sort(),
  }
}

export function canonicalStringify(value) {
  if (value === null || typeof value === 'boolean' || typeof value === 'string' || typeof value === 'number') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return '[' + value.map(item => canonicalStringify(item)).join(',') + ']'
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).filter(k => value[k] !== undefined).sort()
    return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringify(value[k])).join(',') + '}'
  }
  throw new Error('Nilai tidak dapat dikanonisasi.')
}

export function canonicalDigest(value) {
  return sha256Hex(canonicalStringify(value))
}

export function splitStructuredRecord(docId, metadata, rawPayload, {
  maxInlineBytes = DEFAULT_MAX_INLINE_BYTES,
  chunkSliceChars = DEFAULT_CHUNK_SLICE_CHARS,
} = {}) {
  if (typeof docId !== 'string' || !docId.trim()) throw new Error('ID dokumen wajib terisi.')
  const serialized = canonicalStringify(rawPayload)
  const payloadBytes = Buffer.byteLength(serialized, 'utf8')
  const payloadSha256 = sha256Hex(serialized)

  if (payloadBytes <= maxInlineBytes) {
    return {
      header: {
        id: docId,
        data: {
          ...metadata,
          chunked: false,
          chunkCount: 0,
          payloadBytes,
          payloadSha256,
          rawData: rawPayload,
        },
      },
      chunks: [],
    }
  }

  const slices = []
  for (let offset = 0; offset < serialized.length; offset += chunkSliceChars) {
    slices.push(serialized.slice(offset, offset + chunkSliceChars))
  }

  const chunks = slices.map((sliceJson, partIndex) => ({
    id: `${docId}__part_${String(partIndex).padStart(3, '0')}`,
    data: {
      parentId: docId,
      partIndex,
      partCount: slices.length,
      sourceGroup: metadata.sourceGroup ?? '',
      npsn: metadata.npsn ?? '',
      institutionId: metadata.institutionId ?? '',
      academicYear: metadata.academicYear ?? '',
      isTestScope: Boolean(metadata.isTestScope),
      sliceBytes: Buffer.byteLength(sliceJson, 'utf8'),
      sliceSha256: sha256Hex(sliceJson),
      sliceJson,
    },
  }))

  return {
    header: {
      id: docId,
      data: {
        ...metadata,
        chunked: true,
        chunkCount: chunks.length,
        chunkIds: chunks.map(c => c.id),
        payloadBytes,
        payloadSha256,
      },
    },
    chunks,
  }
}

export function reassembleStructuredRecord(headerData, chunkRows = []) {
  if (!headerData || typeof headerData !== 'object') {
    throw new Error('Header rekaman tidak valid.')
  }
  if (headerData.chunked === false) {
    if (!Object.hasOwn(headerData, 'rawData')) throw new Error('Data langsung tidak ditemukan pada header.')
    const digest = canonicalDigest(headerData.rawData)
    if ( digest !== headerData.payloadSha256 ) {
      throw new Error('Pemeriksaan integritas data langsung gagal.')
    }
    return headerData.rawData
  }
  if (headerData.chunked !== true || !Number.isInteger(headerData.chunkCount) || headerData.chunkCount < 1) {
    throw new Error('Metadata pecahan dokumen tidak valid.')
  }
  if (chunkRows.length !== headerData.chunkCount) {
    throw new Error(`Jumlah pecahan tidak cocok (${chunkRows.length}/${headerData.chunkCount}).`)
  }
  const ordered = [...chunkRows].sort((a, b) => Number(a.data?.partIndex) - Number(b.data?.partIndex))
  let joined = ''
  for (let index = 0; index < ordered.length; index++) {
    const chunk = ordered[index]?.data
    if (!chunk || chunk.partIndex !== index || chunk.partCount !== headerData.chunkCount) {
      throw new Error('Urutan pecahan dokumen rusak.')
    }
    if (typeof chunk.sliceJson !== 'string' || sha256Hex(chunk.sliceJson) !== chunk.sliceSha256) {
      throw new Error('Pemeriksaan integritas pecahan dokumen gagal.')
    }
    joined += chunk.sliceJson
  }
  if (sha256Hex(joined) !== headerData.payloadSha256) {
    throw new Error('Pemeriksaan integritas gabungan dokumen gagal.')
  }
  return JSON.parse(joined)
}
