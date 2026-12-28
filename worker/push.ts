import { importPKCS8, SignJWT } from 'jose'
import { normalizeDatabaseId } from './firestore.ts'

type Env = {
  FIREBASE_SERVICE_ACCOUNT?: string
  VITE_FIREBASE_PROJECT_ID: string
  VITE_FIREBASE_DATABASE_ID: string
}
type User = { uid: string; admin: boolean; approved: boolean; role: string; status: string }
type Target =
  | { mode: 'new_registration' }
  | { mode: 'approval_decision'; uid: string }
  | { mode: 'broadcast'; scope: 'all' | 'role' | 'school'; value: string }
type Notice = { title: string; body: string; link: string; target: Target }
type Doc = { name: string; updateTime?: string; fields?: Record<string, { stringValue?: string }> }
type Delivery = { token: string; doc: Doc }
const roles = ['Guru Kelas', 'Guru Mapel', 'Kepala Sekolah', 'Pengawas', 'Super Admin']
const routes = ['/', '/?modul=pemberitahuan', '/?modul=superadmin']
const oauth = 'https://oauth2.googleapis.com/token'
const firestore = 'https://firestore.googleapis.com/v1/'
const uidPattern = /^[A-Za-z0-9_-]{1,128}$/
const pageSize = 100
const maxPages = 10
const maxDeliveries = 400

function failure(status: number, error: string) {
  return Response.json({ error }, { status })
}

function parseNotice(input: unknown, user: User): Notice | Response {
  const invalid = () => failure(400, 'Mode, isi, tautan, atau sasaran pemberitahuan tidak valid.')
  const denied = () => failure(403, 'Pengiriman tidak diizinkan untuk akun ini.')
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid()
  const { mode, title, body, targetUid, targetScope, targetValue, link = '/' } =
    input as Record<string, unknown>
  if (typeof link !== 'string' || !routes.includes(link)) return invalid()
  if (mode === 'new_registration') {
    if (user.status !== 'pending' || user.approved || user.admin) return denied()
    if (targetUid !== undefined || targetScope !== undefined || targetValue !== undefined) return invalid()
    // Older clients supply applicant details. Never forward them to lock screens.
    return {
      title: 'Pendaftar baru EduMuria',
      body: 'Ada pengajuan akun yang menunggu persetujuan.',
      link: '/?modul=superadmin',
      target: { mode },
    }
  }
  if (mode !== 'broadcast' && mode !== 'approval_decision') return invalid()
  if (!user.admin || !user.approved) return denied()
  if (typeof title !== 'string' || !title.trim() || title.length > 120 ||
      typeof body !== 'string' || !body.trim() || body.length > 500) return invalid()
  const content = { title: title.trim(), body: body.trim(), link }
  if (mode === 'approval_decision') {
    if (typeof targetUid !== 'string' || !uidPattern.test(targetUid) ||
        targetScope !== undefined || targetValue !== undefined) return invalid()
    return { ...content, target: { mode, uid: targetUid } }
  }
  if (targetUid !== undefined ||
      (targetScope !== 'all' && targetScope !== 'role' && targetScope !== 'school')) return invalid()
  const value = targetValue === undefined ? '' : targetValue
  if (typeof value !== 'string' ||
      (targetScope === 'all' && value !== '') ||
      (targetScope === 'role' && !roles.includes(value)) ||
      (targetScope === 'school' && !/^[A-Za-z0-9_-]{1,40}$/.test(value))) return invalid()
  return { ...content, target: { mode, scope: targetScope, value } }
}

async function authorize(secret: string, project: string) {
  const account = JSON.parse(secret)
  if (!account.client_email || !account.private_key || account.project_id !== project) {
    throw new Error('Konfigurasi layanan tidak cocok.')
  }
  const key = await importPKCS8(account.private_key, 'RS256')
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
  }).setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.client_email).setAudience(oauth)
    .setIssuedAt().setExpirationTime('5m').sign(key)
  const response = await fetch(oauth, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  if (!response.ok) throw new Error('OAuth')
  const data = await response.json() as { access_token?: string }
  if (!data.access_token) throw new Error('OAuth')
  return { Authorization: `Bearer ${data.access_token}` }
}

function eligible(target: Target, profile: Doc) {
  const status = profile.fields?.approvalStatus?.stringValue
  const role = profile.fields?.role?.stringValue
  if (target.mode === 'approval_decision') return status === 'approved' || status === 'rejected'
  if (status !== 'approved') return false
  if (target.mode === 'new_registration') return role === 'Super Admin'
  if (target.scope === 'role') return role === target.value
  if (target.scope === 'school') return profile.fields?.npsn?.stringValue === target.value
  return target.scope === 'all'
}

// Token documents are client-written. Resolve current recipient permissions from user records.
async function recipients(root: string, headers: { Authorization: string }, target: Target) {
  const devices = new Map<string, Delivery>()
  let cursor = ''
  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`${firestore}${root}/fcm_tokens`)
    url.searchParams.set('pageSize', String(pageSize))
    for (const key of ['uid', 'token']) url.searchParams.append('mask.fieldPaths', key)
    if (cursor) url.searchParams.set('pageToken', cursor)
    const res = await fetch(url, { headers })
    if (!res.ok) throw new Error('Firestore')
    const data = await res.json() as { documents?: Doc[]; nextPageToken?: string }
    const byUser = new Map<string, Delivery[]>()
    for (const doc of data.documents ?? []) {
      const uid = doc.fields?.uid?.stringValue
      const token = doc.fields?.token?.stringValue
      if (!uid || !uidPattern.test(uid) || !token || token.length > 4096) continue
      if (target.mode === 'approval_decision' && uid !== target.uid) continue
      const name = `${root}/users/${uid}`
      const list = byUser.get(name) ?? []
      list.push({ token, doc })
      byUser.set(name, list)
    }
    if (byUser.size) {
      const profiles = await fetch(`${firestore}${root}:batchGet`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documents: [...byUser.keys()],
          mask: { fieldPaths: ['approvalStatus', 'role', 'npsn'] },
        }),
      })
      if (!profiles.ok) throw new Error('Firestore')
      const rows = await profiles.json() as Array<{ found?: Doc; missing?: string }>
      for (const { found, missing } of rows) {
        if (missing) byUser.delete(missing)
        if (!found) continue
        if (eligible(target, found)) {
          for (const item of byUser.get(found.name) ?? []) devices.set(item.token, item)
        }
        byUser.delete(found.name)
      }
      if (byUser.size) throw new Error('Profil tidak lengkap.')
    }
    // Don't send a partial broadcast when the job is too large.
    if (devices.size > maxDeliveries) return null
    cursor = data.nextPageToken ?? ''
    if (!cursor) return [...devices.values()]
  }
  return null
}

async function deliver(
  project: string, root: string, headers: { Authorization: string },
  { title, body, link }: Notice, { token, doc }: Delivery, origin: string,
) {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        token,
        notification: { title, body },
        data: { title, body, url: link },
        webpush: {
          notification: { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png' },
          fcm_options: { link: new URL(link, origin).href },
        },
      },
    }),
  })
  if (response.ok) {
    await response.body?.cancel()
    return true
  }
  const result = await response.json() as { error?: { details?: { errorCode?: string }[] } }
  const prefix = `${root}/fcm_tokens/`
  if (result.error?.details?.some(d => d.errorCode === 'UNREGISTERED') &&
      doc.updateTime && doc.name.startsWith(prefix) && /^[a-zA-Z0-9_-]+$/.test(doc.name.slice(prefix.length))) {
    // Never delete a token refreshed after this batch was read.
    const url = new URL(firestore + doc.name)
    url.searchParams.set('currentDocument.updateTime', doc.updateTime)
    const deleted = await fetch(url, { method: 'DELETE', headers })
    await deleted.body?.cancel()
  }
  return false
}

/** The Hono authentication middleware supplies the verified caller, never request JSON. */
export async function push(request: Request, env: Env, user: User): Promise<Response> {
  if (!user.uid) return failure(401, 'Silakan masuk terlebih dahulu.')
  if (request.method !== 'POST') return failure(405, 'Metode tidak diizinkan.')
  const notice = parseNotice(await request.json().catch(() => null), user)
  if (notice instanceof Response) return notice
  const { FIREBASE_SERVICE_ACCOUNT: secret, VITE_FIREBASE_PROJECT_ID: project,
    VITE_FIREBASE_DATABASE_ID: database } = env
  if (!secret || !project || !database) return failure(503, 'Layanan notifikasi belum dikonfigurasi.')
  try {
    const headers = await authorize(secret, project)
    const root = `projects/${project}/databases/${normalizeDatabaseId(database)}/documents`
    const devices = await recipients(root, headers, notice.target)
    if (!devices) return failure(422, 'Daftar penerima terlalu besar untuk satu pengiriman.')
    const origin = new URL(request.url).origin
    let sentCount = 0
    for (let i = 0; i < devices.length; i += 5) {
      const results = await Promise.allSettled(
        devices.slice(i, i + 5).map(item => deliver(project, root, headers, notice, item, origin)),
      )
      sentCount += results.filter(r => r.status === 'fulfilled' && r.value).length
    }
    const failedCount = devices.length - sentCount
    return Response.json({ ok: failedCount === 0, sentCount, failedCount, totalMatched: devices.length })
  } catch {
    return failure(502, 'Layanan pengiriman notifikasi tidak dapat dihubungi.')
  }
}
