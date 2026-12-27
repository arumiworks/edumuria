/**
 * Cloudflare Worker route: /api/storage/*
 * Serves and stores EduMuria binary assets (school logos & gzipped modul ajar/soal) on Cloudflare R2.
 *
 * Bindings / Env:
 * - EDUMURIA_BUCKET          : R2Bucket binding (`edumuria-assets`)
 * - VITE_FIREBASE_PROJECT_ID : Firebase project ID for verifying Firebase Auth ID tokens
 */

interface R2ObjectBodyLike {
  body: ReadableStream
  httpMetadata?: { contentType?: string }
  size: number
  etag: string
}

interface R2BucketLike {
  get(key: string): Promise<R2ObjectBodyLike | null>
  put(
    key: string,
    value: ArrayBuffer | ReadableStream | string,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>
}

interface Env {
  EDUMURIA_BUCKET?: R2BucketLike
  VITE_FIREBASE_PROJECT_ID?: string
}

const ALLOWED_PREFIXES = ['school_logos/', 'modul_konten/', 'modul_index/', 'school_data/']

function sanitizeObjectPath(raw: string): string | null {
  const cleaned = raw.replace(/^\/+/, '').replace(/\\/g, '/')
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\0')) return null
  if (!ALLOWED_PREFIXES.some((p) => cleaned.startsWith(p))) return null
  return cleaned
}

function decodeObjectPath(raw: string): string | null {
  try {
    return sanitizeObjectPath(decodeURIComponent(raw))
  } catch {
    return null
  }
}

function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(padded)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

interface JwkKey extends JsonWebKey {
  kid?: string
}

interface JwkCache {
  keys: JwkKey[]
  expiresAt: number
}
let jwkCache: JwkCache | null = null

async function getFirebaseJwks(): Promise<JwkKey[]> {
  if (jwkCache && Date.now() < jwkCache.expiresAt) return jwkCache.keys
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  )
  if (!res.ok) throw new Error('Gagal mengambil kunci publik Firebase.')
  const data = (await res.json()) as { keys?: JwkKey[] }
  const keys = data.keys ?? []
  jwkCache = { keys, expiresAt: Date.now() + 30 * 60 * 1000 }
  return keys
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string,
): Promise<{ uid: string } | null> {
  try {
    const parts = idToken.split('.')
    if (parts.length !== 3) return null
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]))) as {
      alg?: string
      kid?: string
    }
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as {
      aud?: string
      iss?: string
      sub?: string
      exp?: number
    }
    if (header.alg !== 'RS256' || !header.kid) return null
    if (payload.aud !== projectId) return null
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null
    if (!payload.sub || !payload.exp || payload.exp * 1000 < Date.now()) return null

    const jwks = await getFirebaseJwks()
    const jwk = jwks.find((k) => k.kid === header.kid)
    if (!jwk) return null

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    const signature = base64UrlDecode(parts[2])
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature.buffer as ArrayBuffer,
      signingInput,
    )
    return valid ? { uid: payload.sub } : null
  } catch {
    return null
  }
}

export async function onRequestGet(context: {
  request: Request
  env: Env
  params: { path?: string | string[] }
}): Promise<Response> {
  const { request, env, params } = context
  if (!env.EDUMURIA_BUCKET) {
    return Response.json({ error: 'Binding R2 EDUMURIA_BUCKET belum terkonfigurasi.' }, { status: 500 })
  }

  const rawPath = Array.isArray(params.path) ? params.path.join('/') : String(params.path || '')
  const objectKey = decodeObjectPath(rawPath)
  if (!objectKey) {
    return Response.json({ error: 'Path objek tidak valid.' }, { status: 400 })
  }

  // school_logos/* are public UI assets; modul_konten/*, modul_index/*, and school_data/* require a valid Firebase Auth Bearer token
  if (
    objectKey.startsWith('modul_konten/') ||
    objectKey.startsWith('modul_index/') ||
    objectKey.startsWith('school_data/')
  ) {
    const authHeader = request.headers.get('Authorization') || ''
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const projectId = (env.VITE_FIREBASE_PROJECT_ID || 'edumuriaapp').trim()
    const verified = idToken ? await verifyFirebaseIdToken(idToken, projectId) : null
    if (!verified) {
      return Response.json({ error: 'Diperlukan login EduMuria untuk mengakses arsip ini.' }, { status: 401 })
    }
  }

  const obj = await env.EDUMURIA_BUCKET.get(objectKey)
  if (!obj) {
    return Response.json({ error: 'File tidak ditemukan di R2.' }, { status: 404 })
  }

  const url = new URL(request.url)
  const wantUnpack =
    url.searchParams.get('unpack') === '1' &&
    (objectKey.endsWith('.bin') || objectKey.endsWith('.json.gz'))

  if (wantUnpack) {
    const decompressed = obj.body.pipeThrough(new DecompressionStream('gzip'))
    return new Response(decompressed, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, max-age=3600',
        ETag: obj.etag,
      },
    })
  }

  const contentType =
    obj.httpMetadata?.contentType ||
    (objectKey.endsWith('.png')
      ? 'image/png'
      : objectKey.endsWith('.json')
        ? 'application/json; charset=utf-8'
        : objectKey.endsWith('.bin')
          ? 'application/gzip'
          : 'application/octet-stream')

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': objectKey.startsWith('school_logos/')
        ? 'public, max-age=86400'
        : 'private, max-age=3600',
      ETag: obj.etag,
    },
  })
}

export async function onRequestPut(context: {
  request: Request
  env: Env
  params: { path?: string | string[] }
}): Promise<Response> {
  const { request, env, params } = context
  if (!env.EDUMURIA_BUCKET) {
    return Response.json({ error: 'Binding R2 EDUMURIA_BUCKET belum terkonfigurasi.' }, { status: 500 })
  }

  const rawPath = Array.isArray(params.path) ? params.path.join('/') : String(params.path || '')
  const objectKey = decodeObjectPath(rawPath)
  if (!objectKey) {
    return Response.json({ error: 'Path objek tidak valid.' }, { status: 400 })
  }

  const authHeader = request.headers.get('Authorization') || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  const projectId = (env.VITE_FIREBASE_PROJECT_ID || 'edumuriaapp').trim()
  const verified = idToken ? await verifyFirebaseIdToken(idToken, projectId) : null
  if (!verified) {
    return Response.json({ error: 'Autentikasi tidak valid.' }, { status: 401 })
  }

  const buf = await request.arrayBuffer()
  if (buf.byteLength > 5 * 1024 * 1024) {
    return Response.json({ error: 'Ukuran file maksimal 5 MB.' }, { status: 413 })
  }

  const contentType = request.headers.get('Content-Type') || 'application/octet-stream'
  await env.EDUMURIA_BUCKET.put(objectKey, buf, { httpMetadata: { contentType } })
  return Response.json({ ok: true, key: objectKey, bytes: buf.byteLength })
}
