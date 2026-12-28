import { createRemoteJWKSet, decodeProtectedHeader, importPKCS8, jwtVerify, SignJWT } from 'jose'

const jwks = createRemoteJWKSet(new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
), { timeoutDuration: 5000 })
const oauth = 'https://oauth2.googleapis.com/token'
const validUid = /^[A-Za-z0-9_-]{1,128}$/
const roles = new Set(['Guru Kelas', 'Guru Mapel', 'Kepala Sekolah', 'Pengawas', 'Super Admin'])

export async function verifyIdentity(request: Request, projectId: string): Promise<string | null> {
  const header = request.headers.get('Authorization')
  if (!projectId || !header || header.length > 16384) return null
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(header)?.[1]
  if (!token) return null
  try {
    const { alg, kid } = decodeProtectedHeader(token)
    if (alg !== 'RS256' || typeof kid !== 'string' || !kid.trim()) return null
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ['RS256'],
      issuer: 'https://securetoken.google.com/' + projectId,
      audience: projectId,
      requiredClaims: ['sub', 'iat', 'exp', 'auth_time'],
    })
    const now = Math.floor(Date.now() / 1000)
    if (payload.aud !== projectId || typeof payload.sub !== 'string' || !validUid.test(payload.sub) ||
        typeof payload.iat !== 'number' || payload.iat > now ||
        typeof payload.auth_time !== 'number' || payload.auth_time > now) return null
    return payload.sub
  } catch {
    return null
  }
}

// Keep only a completed token in this isolate, never a request's in-flight I/O.
let cached: { account: string; expires: number; token: string } | undefined

export async function serviceToken(secret: string, projectId: string): Promise<string> {
  try {
    const account = JSON.parse(secret) as Record<string, unknown>
    const { client_email: email, private_key: pem, project_id: project } = account
    if (!projectId || project !== projectId || typeof email !== 'string' || !email ||
        typeof pem !== 'string' || !pem) throw new Error()
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))
    const id = btoa(String.fromCharCode(...new Uint8Array(digest)))
    const now = Math.floor(Date.now() / 1000)
    if (cached?.account === id && cached.expires > now + 90) return cached.token

    const key = await importPKCS8(pem, 'RS256')
    const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(email)
      .setAudience(oauth)
      .setIssuedAt(now)
      .setExpirationTime(now + 3600)
      .sign(key)
    const response = await fetch(oauth, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    })
    if (!response.ok) throw new Error()
    const result = await response.json() as { access_token?: unknown; expires_in?: unknown }
    const token = result.access_token
    if (typeof token !== 'string' || !token.trim()) throw new Error()
    if (typeof result.expires_in === 'number' && result.expires_in > 90) {
      cached = { account: id, expires: now + Math.min(result.expires_in, 3600), token }
    }
    return token
  } catch {
    throw new Error('Autentikasi layanan Firestore gagal.')
  }
}

export type Principal = {
  uid: string
  admin: boolean
  status: string
  approved: boolean
  role: string
  npsn: string
  schools: string[]
  kelasAmpuan: string
  mataPelajaran: string
}

type Fields = Record<string, unknown>

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function school(value: unknown): string {
  const id = text(value).trim()
  return /^[A-Za-z0-9-][A-Za-z0-9_-]{0,119}$/.test(id) ? id : ''
}

function schoolsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.map(school).filter(Boolean) : []
}

// Accept only top-level fields from a server-decoded Firestore profile.
export function toPrincipal(uid: string, profile: Fields | undefined, bootstrap: Fields | undefined): Principal {
  const initial = validUid.test(uid) && text(bootstrap?.superAdminUid) === uid
  const status = text(profile?.approvalStatus) || (initial && !profile ? 'approved' : 'missing')
  const role = initial ? 'Super Admin' : text(profile?.role)
  const approved = validUid.test(uid) && status === 'approved' && roles.has(role)
  const admin = approved && role === 'Super Admin'
  const npsn = approved ? school(profile?.npsn) : ''
  const schools = new Set(npsn ? [npsn] : [])
  if (approved && role === 'Pengawas') {
    for (const id of schoolsOf(profile?.binaanNpsn)) schools.add(id)
    for (const id of schoolsOf(profile?.excludedBinaanNpsn)) schools.delete(id)
  }
  const kelasAmpuan = approved ? text(profile?.kelasAmpuan).trim() : ''
  const mataPelajaran = approved ? text(profile?.mataPelajaran).trim() : ''
  return {
    uid, admin, status, approved, role: approved ? role : '',
    npsn: schools.has(npsn) ? npsn : '', schools: [...schools],
    kelasAmpuan, mataPelajaran,
  }
}

function institutionFields(item: unknown): Fields | undefined {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return undefined
  const row = item as Fields
  if (row.data && typeof row.data === 'object' && !Array.isArray(row.data)) return row.data as Fields
  return row
}

// Adds schools in the same kecamatan. Call only with a server-side directory.
export function expandSupervisorSchools(
  principal: Principal,
  profile: Fields | undefined,
  institutions: readonly unknown[],
): Principal {
  if (principal.admin || !principal.approved || principal.role !== 'Pengawas') return principal
  const kecamatan = text(profile?.kecamatan).trim().toLowerCase()
  if (!kecamatan) return principal
  const schools = new Set(principal.schools)
  const excluded = new Set(schoolsOf(profile?.excludedBinaanNpsn))
  for (const item of institutions) {
    const data = institutionFields(item)
    if (!data) continue
    const row = item as Fields
    const npsn = school(data.npsn) || school(row.id)
    const same = text(data.kecamatan).trim().toLowerCase() === kecamatan
    if (npsn && same && !excluded.has(npsn)) schools.add(npsn)
  }
  for (const id of excluded) schools.delete(id)
  return {
    ...principal,
    npsn: schools.has(principal.npsn) ? principal.npsn : '',
    schools: [...schools],
  }
}
