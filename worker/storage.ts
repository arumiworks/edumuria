type StorageUser = {
  uid: string
  npsn: string
  role: string
  admin: boolean
  schools: string[]
}

const schoolId = /^[A-Za-z0-9-][A-Za-z0-9_-]{0,119}$/
const jsonType = 'application/json; charset=utf-8'
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  Vary: 'Authorization',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
}

function error(status: number, message: string) {
  return Response.json({ error: message }, {
    status,
    headers: status === 405 ? { ...privateHeaders, Allow: 'GET' } : privateHeaders,
  })
}

function allowed(user: StorageUser, npsn: string) {
  if (!schoolId.test(npsn)) return false
  if (user.admin) return true
  if (user.role === 'Pengawas') return user.schools.includes(npsn)
  return ['Guru Kelas', 'Guru Mapel', 'Kepala Sekolah'].includes(user.role) && user.npsn === npsn
}

function objectKey(path: string): string | null {
  const prefix = '/api/storage/'
  if (!path.startsWith(prefix)) return null
  const raw = path.slice(prefix.length)
  if (/%2f|%5c/i.test(raw)) return null
  try {
    const key = decodeURIComponent(raw)
    if (!key || key.length > 1024 || key.includes('..') || /[\\%?#\p{Cc}]/u.test(key)) return null
    return key.split('/').every(part => part && part !== '.') ? key : null
  } catch {
    return null
  }
}

// Bound decoded data before parsing. A small gzip object can expand considerably.
async function readJson(obj: R2ObjectBody, gzip: boolean, maxBytes: number) {
  const stream = gzip ? obj.body.pipeThrough(new DecompressionStream('gzip')) : obj.body
  const reader = stream.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new Error('Dokumen terlalu besar.')
    }
    text += decoder.decode(value, { stream: true })
  }
  const data: unknown = JSON.parse(text + decoder.decode())
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Dokumen tidak valid.')
  return data as Record<string, unknown>
}

async function indexFor(bucket: R2Bucket, npsn: string) {
  const obj = await bucket.get('modul_index/' + npsn + '.json')
  if (!obj) return null
  const index = await readJson(obj, false, 4 * 1024 * 1024)
  if (index.npsn !== npsn || !Array.isArray(index.items)) throw new Error('Indeks tidak sesuai.')
  return { ...index, items: index.items as unknown[] }
}

async function logo(bucket: R2Bucket, key: string) {
  const obj = await bucket.get(key)
  if (!obj) return error(404, 'Logo tidak ditemukan.')
  if (obj.size > 4 * 1024 * 1024) return error(413, 'Logo terlalu besar.')
  const data = new Uint8Array(await obj.arrayBuffer())
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => data[i] === v)
  const jpeg = data[0] === 255 && data[1] === 216 && data[2] === 255
  const webp = String.fromCharCode(...data.subarray(0, 4), ...data.subarray(8, 12)) === 'RIFFWEBP'
  if (!png && !jpeg && !webp) return error(415, 'Format logo tidak didukung.')
  return new Response(data, {
    headers: {
      'Content-Type': png ? 'image/png' : jpeg ? 'image/jpeg' : 'image/webp',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  })
}

// Only the trusted migration process may write bundles, indexes or module content.
export async function storage(request: Request, bucket: R2Bucket, user: StorageUser | null): Promise<Response> {
  if (request.method !== 'GET') return error(405, 'Penyimpanan hanya dapat dibaca.')
  const url = new URL(request.url)
  const key = objectKey(url.pathname)
  if (!key) return error(400, 'Jalur objek tidak valid.')
  const denied = () => error(403, 'Anda tidak dapat mengakses berkas ini.')
  const missing = () => error(404, 'Berkas tidak ditemukan.')
  const unpack = url.searchParams.get('unpack') === '1'
  try {
    if (/^school_logos\/[a-zA-Z0-9-][a-zA-Z0-9_-]{0,119}\.png$/.test(key)) return await logo(bucket, key)
    if (!user?.uid) return error(401, 'Silakan masuk dahulu.')

    const indexId = /^modul_index\/([^/]+)\.json$/.exec(key)?.[1]
    if (indexId) {
      if (!allowed(user, indexId)) return denied()
      const index = await indexFor(bucket, indexId)
      return index ? Response.json(index, { headers: privateHeaders }) : missing()
    }

    if (key === 'school_data/_global.json.gz') {
      if (!user.admin) return denied()
    } else if (/^modul_konten\/[^/]+\/[^/]+\/[^/]+\/[^/]+\.bin$/.test(key)) {
      // Legacy institution IDs in module paths need not be NPSNs. The trusted
      // per-school index must explicitly contain this exact object key.
      const npsn = url.searchParams.get('npsn') ?? (user.npsn || (user.schools.length === 1 ? user.schools[0] : ''))
      if (!allowed(user, npsn)) return denied()
      const index = await indexFor(bucket, npsn)
      if (!index?.items.some(row => row && typeof row === 'object' && 'storagePath' in row && row.storagePath === key)) {
        return denied()
      }
    } else {
      const file = /^school_data\/([^/]+)\.json\.gz$/.exec(key)?.[1]
      if (!file) return error(400, 'Jenis objek tidak didukung.')
      const archive = file.endsWith('_archive')
      const npsn = archive ? file.slice(0, -'_archive'.length) : file
      if (!allowed(user, npsn) || (archive && !user.admin && user.role !== 'Kepala Sekolah')) return denied()
      const obj = await bucket.get(key)
      if (!obj) return missing()
      const data = await readJson(obj, true, 16 * 1024 * 1024)
      if (data.npsn !== npsn) return denied()
      if (user.role === 'Pengawas') data.bookEntries = []
      if (archive) {
        data.aktivasiGuru = []
        if (!user.admin) {
          data.adminMessages = []
          data.transferRequests = []
        }
      }
      const response = Response.json(data, { headers: privateHeaders })
      if (unpack || !response.body) return response
      return new Response(response.body.pipeThrough(new CompressionStream('gzip')), {
        headers: { ...privateHeaders, 'Content-Type': 'application/gzip' },
      })
    }

    const obj = await bucket.get(key)
    if (!obj) return missing()
    return new Response(unpack ? obj.body.pipeThrough(new DecompressionStream('gzip')) : obj.body, {
      headers: { ...privateHeaders, 'Content-Type': unpack ? jsonType : 'application/gzip' },
    })
  } catch {
    return error(502, 'Berkas tidak dapat dibaca. Silakan coba lagi.')
  }
}
