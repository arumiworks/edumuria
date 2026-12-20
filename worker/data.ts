import type { Principal } from './auth.ts'
import type { Change, DbRow, RecordData, firestore } from './firestore.ts'

type DB = ReturnType<typeof firestore>
const school = new Set(['students','attendance','journals','class_schedules','class_books',
  'rpm_modules','question_bank','grades','formative_grades','student_faces','ljk_templates','kaldik_events'])
const central = new Set(['announcements','notifications_log','changelog_entries'])
const roles = ['Guru Kelas','Guru Mapel','Kepala Sekolah','Pengawas']
const editable = new Set(['nama','nip','namaSekolah','bentukSekolah','kecamatan','desa','kodePos','alamatSekolah',
  'kelasAmpuan','mataPelajaran','geminiModel','dailyReminderEnabled','schoolLogoUrl','updatedAt'])
const fields = new Set(['createdAt','updatedAt','tanggal','awal'])
const ops = ['create','replace','update','merge','delete']
const denied = () => Response.json({error:'Anda tidak memiliki akses untuk tindakan ini.'},{status:403})
const bad = () => Response.json({error:'Permintaan data tidak valid.'},{status:400})
const ok = (rows: unknown[]) => Response.json({rows})
const object = (v:unknown): v is RecordData => v !== null && typeof v === 'object' && !Array.isArray(v)
const validId = (v:unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512 &&
  !/[\\/\x00-\x1f]/.test(v) && v !== '.' && v !== '..' && !/^__.*__$/.test(v)
const cleanUser = (data:RecordData) => Object.fromEntries(Object.entries(data).filter(([k]) =>
  editable.has(k) || ['npsn','role','requestedRole','email','approvalStatus','approvalNote','approvedBy',
    'createdAt','approvedAt','binaanNpsn','excludedBinaanNpsn','isDummy'].includes(k)))
function canRead(user:Principal, npsn:unknown) {
  if (user.admin) return true
  return typeof npsn === 'string' && !!npsn && (user.role === 'Pengawas'
    ? user.schools.includes(npsn) : roles.includes(user.role) && npsn === user.npsn)
}
function visible(user:Principal, col:string, data:RecordData) {
  if (user.admin) return true
  if (col === 'announcements') {
    if (data.targetScope === 'role') return data.targetValue === user.role && (!data.npsn || canRead(user,data.npsn))
    if (data.targetScope === 'school') return canRead(user,data.targetValue)
    if (data.targetScope === 'all') return true
    return canRead(user,data.npsn)
  }
  if (col === 'changelog_entries') return true
  if (!school.has(col) || !canRead(user,data.npsn)) return false
  if (user.role === 'Pengawas' && ['student_faces','class_books'].includes(col)) return false
  return true
}

async function list(db:DB, user:Principal, q:RecordData) {
  const col = q.collection
  if (!user.approved || typeof col !== 'string' || !(school.has(col) || central.has(col) || col === 'users')) return denied()
  if (!user.admin && (col === 'users' || q.dummy)) return denied()
  if (!user.admin && (col === 'notifications_log' || (user.role === 'Pengawas' && ['student_faces','class_books'].includes(col)))) return ok([])
  const limit = Number(q.limit ?? 500)
  if (!Number.isInteger(limit) || limit < 1 || limit > 1500) return bad()
  if (q.order !== undefined && !fields.has(String(q.order))) return bad()
  const query = { limit, dummy: q.dummy === true ? true : undefined,
    order: typeof q.order === 'string' ? q.order : undefined, dir: q.dir === 'desc' ? 'desc' as const : 'asc' as const }
  let rows: DbRow[]
  if (school.has(col) && (q.npsn || !user.admin)) {
    const npsn = q.npsn ?? user.npsn
    if (!npsn && user.role === 'Pengawas') return ok([])
    if (typeof npsn !== 'string' || !canRead(user,npsn)) return denied()
    rows = await db.list(col,{limit,npsn})
  } else rows = await db.list(col,query)
  return ok(rows.filter(r => visible(user,col,r.data)).map(r => ({id:r.id,data:col === 'users' ? cleanUser(r.data) : r.data})))
}

async function authorizeChange(user: Principal, input: RecordData, db:DB): Promise<Change | null> {
  const {collection:col, id, op} = input
  if (typeof col !== 'string' || !validId(id) || typeof op !== 'string' || !ops.includes(op)) return null
  if (!school.has(col) && !central.has(col) && !['users','fcm_tokens'].includes(col)) return null
  if (!user.approved && !(col === 'users' && id === user.uid)) return null
  const deleting = op === 'delete'
  if (!deleting && !object(input.data)) return null
  const data:RecordData = deleting ? {} : {...input.data as RecordData}
  if (['geminiApiKey','apiKey','private_key','password','__proto__','constructor','prototype'].some(k => Object.hasOwn(data,k))) return null
  if (!user.admin && data.isDummy) return null
  if (!user.admin && (col === 'notifications_log' || col === 'changelog_entries')) return null
  if (!user.admin && col === 'announcements' && user.role !== 'Kepala Sekolah') return null
  if (!user.admin && school.has(col) && !roles.slice(0,3).includes(user.role)) return null
  if (!user.admin && op === 'create' && !school.has(col) && col !== 'announcements') return null
  const old = op === 'create' ? null : await db.get(col,id)
  if (!old && ['update','delete'].includes(op)) return null
  if (col === 'users') {
    if (user.admin) {
      if (id === user.uid && deleting) return null
      if ('role' in data && ![...roles,'Super Admin'].includes(String(data.role))) return null
      if ('approvalStatus' in data && !['pending','approved','rejected'].includes(String(data.approvalStatus))) return null
    } else {
      if (id !== user.uid || deleting) return null
      if (!old) {
        if (data.approvalStatus !== 'pending' || !roles.includes(String(data.role)) || data.requestedRole !== data.role) return null
        for (const key of Object.keys(data)) if (!editable.has(key) && !['npsn','requestedRole','email','role','approvalStatus','createdAt'].includes(key)) delete data[key]
        data.binaanNpsn = []
        data.excludedBinaanNpsn = []
      } else {
        if (op !== 'update' || !user.approved) return null
        if ('npsn' in data && data.npsn !== user.npsn) return null
        delete data.npsn
        if (Object.keys(data).some(k => !editable.has(k))) return null
      }
    }
  } else if (col === 'fcm_tokens') {
    if (old && old.data.uid !== user.uid) return null
    if (!deleting) {
      if (data.uid !== user.uid || typeof data.token !== 'string' || !data.token) return null
      data.role = user.role
      data.npsn = user.npsn
    }
  } else if (!user.admin) {
    if (!user.npsn || (old && old.data.npsn !== user.npsn)) return null
    if (!deleting) {
      if (data.npsn !== undefined && data.npsn !== user.npsn) return null
      data.npsn = user.npsn
      if (col === 'announcements') {
        data.targetScope = 'school'
        data.targetValue = user.npsn
      }
      if (col === 'student_faces' && (data.studentId !== id || data.consentGiven !== true)) return null
      if ('createdBy' in data) data.createdBy = old?.data.createdBy ?? user.uid
      if ('updatedBy' in data) data.updatedBy = user.uid
    }
  }
  return {collection:col,id,op:old ? op as Change['op'] : 'create',
    ...(old ? {version:old.version} : {}), ...(deleting ? {} : {data})}
}

export async function schoolData(body:unknown, user:Principal, db:DB, profile:DbRow|null, bootstrap:DbRow|null) {
  if (!object(body)) return bad()
  if (body.action === 'get') {
    if (body.collection === 'users' && body.id === user.uid) {
      return ok(profile ? [{id:user.uid, data:cleanUser(profile.data)}] : [])
    }
    if (body.collection === 'system_config' && body.id === 'bootstrap') {
      return ok(bootstrap ? [{id:'bootstrap',data:{superAdminUid:bootstrap.data.superAdminUid}}] : [])
    }
    return denied()
  }
  if (body.action === 'list') return list(db,user,body)
  if (body.action !== 'commit' || !Array.isArray(body.changes) || body.changes.length < 1 || body.changes.length > 500) return bad()
  if (body.changes.length > 2 && !user.admin) return denied()
  const changes:Change[] = []
  for (const item of body.changes) {
    if (!object(item)) return bad()
    const change = await authorizeChange(user,item,db)
    if (!change) return denied()
    changes.push(change)
  }
  await db.commit(changes)
  return ok([])
}
