import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { verifyIdentity, serviceToken, toPrincipal, expandSupervisorSchools } from './auth.ts'
import { ConflictError, firestore, normalizeDatabaseId } from './firestore.ts'
import { schoolData } from './data.ts'
import { storage } from './storage.ts'
import { push } from './push.ts'
import { gemini } from './gemini.ts'

export interface Env {
  VITE_FIREBASE_PROJECT_ID: string
  VITE_FIREBASE_DATABASE_ID: string
  FIREBASE_SERVICE_ACCOUNT: string
  EDUMURIA_BUCKET: R2Bucket
  NOTICE_LIMIT?: RateLimit
  ASSETS?: Fetcher
  RELEASE_SHA?: string
}

const INSTITUTION_PAGE = 1500
const INSTITUTION_PAGE_CAP = 20

async function listInstitutions(db: ReturnType<typeof firestore>) {
  const institutions = []
  let startAfter: string | undefined
  for (let page = 0; page < INSTITUTION_PAGE_CAP; page++) {
    const rows = await db.list('institutions', { limit: INSTITUTION_PAGE, order: '__name__', startAfter })
    institutions.push(...rows)
    if (rows.length < INSTITUTION_PAGE) return institutions
    startAfter = rows[rows.length - 1]?.id
    if (!startAfter) return institutions
  }
  return institutions
}

const app = new Hono<{ Bindings: Env }>()
app.use('/api/*', async (c,next) => {
  c.header('X-Content-Type-Options','nosniff')
  c.header('Cache-Control','private, no-store')
  const origin = c.req.header('Origin')
  if (origin && origin !== new URL(c.req.url).origin) return c.json({error:'Asal permintaan tidak diizinkan.'},403)
  await next()
})
app.get('/api/health', c => {
  const env = c.env
  const ready = !!(env?.VITE_FIREBASE_PROJECT_ID && env?.VITE_FIREBASE_DATABASE_ID &&
    env?.EDUMURIA_BUCKET && env?.FIREBASE_SERVICE_ACCOUNT)
  return c.json({ok:ready, api:'hono', revision:env?.RELEASE_SHA ?? 'unversioned'},ready ? 200 : 503)
})
app.get('/api/storage/school_logos/*', c => storage(c.req.raw,c.env.EDUMURIA_BUCKET,null))
app.use('/api/*', bodyLimit({maxSize: 2 * 1024 * 1024,
  onError: c => c.json({error:'Ukuran permintaan melebihi batas.'},413)}))

app.all('/api/*', async c => {
  const path = c.req.path
  const isFile = path.startsWith('/api/storage/')
  if (!isFile && !['/api/data','/api/push','/api/ai/gemini','/api/health'].includes(path)) {
    return c.json({error:'Rute tidak ditemukan.'},404)
  }
  if (path === '/api/health' || c.req.method !== (isFile ? 'GET' : 'POST')) {
    return c.json({error:'Metode tidak didukung.'},405)
  }
  const env = c.env
  const uid = await verifyIdentity(c.req.raw,env.VITE_FIREBASE_PROJECT_ID)
  if (!uid) return c.json({error:'Silakan masuk kembali.'},401)
  if (!isFile && c.req.header('Content-Type')?.split(';')[0].trim() !== 'application/json') {
    return c.json({error:'Format harus JSON.'},415)
  }
  if (path === '/api/push' && env.NOTICE_LIMIT && !(await env.NOTICE_LIMIT.limit({key:uid})).success) {
    return c.json({error:'Terlalu banyak permintaan.'},429)
  }
  const access = await serviceToken(env.FIREBASE_SERVICE_ACCOUNT,env.VITE_FIREBASE_PROJECT_ID)
  const db = firestore(env.VITE_FIREBASE_PROJECT_ID,normalizeDatabaseId(env.VITE_FIREBASE_DATABASE_ID),access)
  const [profile,bootstrap] = await Promise.all([db.get('users',uid),db.get('system_config','bootstrap')])
  let user = toPrincipal(uid,profile?.data,bootstrap?.data)
  const kecamatan = typeof profile?.data?.kecamatan === 'string' ? profile.data.kecamatan.trim() : ''
  if (user.approved && user.role === 'Pengawas' && kecamatan) {
    try {
      const institutions = await listInstitutions(db)
      user = expandSupervisorSchools(user, profile?.data, institutions)
    } catch {
      // Keep npsn and binaan scope when the directory cannot be listed.
    }
  }
  if (path === '/api/data') {
    const body = await c.req.json().catch(() => null)
    return schoolData(body,user,db,profile,bootstrap)
  }
  if (path === '/api/push') return push(c.req.raw,env,user)
  if (!user.approved) return c.json({error:'Akun belum disetujui.'},403)
  if (path === '/api/ai/gemini') return gemini(c.req.raw)
  return storage(c.req.raw,env.EDUMURIA_BUCKET,user)
})
app.notFound(c => c.json({error:'Rute tidak ditemukan.'},404))
app.onError((err,c) => {
  if (err instanceof ConflictError) return c.json({error:'Data berubah. Muat ulang dan coba lagi.'},409)
  return c.json({error:'Layanan belum dapat memproses permintaan.'},503)
})
export default app
