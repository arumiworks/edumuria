import type { Principal } from './auth.ts'
import type { Change, DbRow, RecordData, firestore } from './firestore.ts'

type DB = ReturnType<typeof firestore>
const school = new Set(['students','attendance','journals','class_schedules','class_books',
  'rpm_modules','question_bank','grades','formative_grades','student_faces','ljk_templates','kaldik_events'])
const central = new Set(['announcements','notifications_log','changelog_entries'])
const messages = 'admin_messages'
const pre02 = new Set([
  'pre02_source_records',
  'pre02_source_chunks',
  'pre02_student_placements',
  'pre02_daily_activity',
  'pre02_deletion_history',
  'pre02_review_queue',
  'pre02_manifests',
])
const pre02AdminOnlySources = new Set([
  'auth_profiles',
  'users_tanpa_kredensial',
  'rtdb_institutions',
  'rtdb_institution_members',
  'rtdb_settings',
  'rtdb_system_stats',
  'rtdb_admin_messages',
  'rtdb_transfer_requests',
  'aktivasi_guru',
  'app_config',
  'academic_curriculum_versions',
  'academic_curriculum_audit',
  'academic_reference_scopes',
  'academic_reference_versions',
  'academic_reference_audit',
])
const pre02PrincipalOnlySources = new Set([
  'principal_records',
  'principal_notifications',
  'supervision_programs',
  'supervision_assessments',
])
const pre02PengawasExcludedSources = new Set([
  'class_rosters',
  'kelas_admin',
  'kelas_admin_sections',
  'buku_tamu_sekolah',
  'class_inventory',
])
const roles = ['Guru Kelas','Guru Mapel','Kepala Sekolah','Pengawas']
const editable = new Set(['nama','nip','namaSekolah','bentukSekolah','kecamatan','desa','kodePos','alamatSekolah',
  'kelasAmpuan','mataPelajaran','geminiModel','dailyReminderEnabled','schoolLogoUrl','updatedAt'])
const fields = new Set(['createdAt','updatedAt','tanggal','awal','date','partIndex'])
const ops = ['create','replace','update','merge','delete']
const denied = () => Response.json({error:'Anda tidak memiliki akses untuk tindakan ini.'},{status:403})
const bad = () => Response.json({error:'Permintaan data tidak valid.'},{status:400})
const ok = (rows: unknown[]) => Response.json({rows})
const object = (v:unknown): v is RecordData => v !== null && typeof v === 'object' && !Array.isArray(v)
const hasUnsafeIdChar = (value: string) => {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code < 32 || value[i] === '\\' || value[i] === '/') return true
  }
  return false
}
const validId = (v:unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512 &&
  !hasUnsafeIdChar(v) && v !== '.' && v !== '..' && !/^__.*__$/.test(v)
const cleanUser = (data:RecordData) => Object.fromEntries(Object.entries(data).filter(([k]) =>
  editable.has(k) || ['npsn','role','requestedRole','email','approvalStatus','approvalNote','approvedBy',
    'createdAt','approvedAt','binaanNpsn','excludedBinaanNpsn','isDummy'].includes(k)))

function canRead(user:Principal, npsn:unknown) {
  if (user.admin) return true
  return typeof npsn === 'string' && !!npsn && (user.role === 'Pengawas'
    ? user.schools.includes(npsn) : roles.includes(user.role) && npsn === user.npsn)
}

const classScoped = new Set(['students','attendance','grades','formative_grades','student_faces','journals'])
const subjectScoped = new Set(['grades','formative_grades'])

function assigned(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function sameLabel(left: string, right: string): boolean {
  return left.toLowerCase() === right.toLowerCase()
}

function classOf(data: RecordData): string {
  for (const key of ['kelas', 'kelasNama', 'className']) {
    const value = assigned(data[key])
    if (value) return value
  }
  return ''
}

function subjectOf(data: RecordData): string {
  for (const key of ['mapel', 'mataPelajaran']) {
    const value = assigned(data[key])
    if (value) return value
  }
  return ''
}

function matchesAssignment(user: Principal, col: string, data: RecordData): boolean {
  const kelasAmpuan = assigned(user.kelasAmpuan)
  if (user.role === 'Guru Kelas' && kelasAmpuan && classScoped.has(col)) {
    const kelas = classOf(data)
    if (col === 'journals' && !kelas) return true
    if (!sameLabel(kelas, kelasAmpuan)) return false
  }
  const mataPelajaran = assigned(user.mataPelajaran)
  if (user.role === 'Guru Mapel' && mataPelajaran && subjectScoped.has(col)) {
    if (!sameLabel(subjectOf(data), mataPelajaran)) return false
  }
  return true
}

function legacyUsernameOf(profile: DbRow | null): string {
  const raw = profile?.data?.legacyUsername
  return typeof raw === 'string' ? raw.trim() : ''
}

function matchesActor(user: Principal, legacyUsername: string, actorValue: unknown, uidValue?: unknown) {
  if (typeof uidValue === 'string' && uidValue === user.uid) return true
  if (typeof actorValue !== 'string' || !actorValue) return false
  return actorValue === user.uid || (!!legacyUsername && actorValue === legacyUsername)
}

function canQueryPre02Collection(user: Principal, col: string, sourceGroup?: string): boolean {
  if (!user.approved) return false
  if (user.admin) return true
  if (col === 'pre02_manifests') return false
  if (col === 'pre02_review_queue') return user.role === 'Kepala Sekolah'
  if (col === 'pre02_deletion_history') return ['Kepala Sekolah', 'Guru Kelas', 'Guru Mapel'].includes(user.role)
  if (col === 'pre02_source_records' || col === 'pre02_source_chunks') {
    if (sourceGroup && pre02AdminOnlySources.has(sourceGroup)) return false
    if (sourceGroup && user.role === 'Pengawas' && pre02PengawasExcludedSources.has(sourceGroup)) return false
    if (sourceGroup && ['Guru Kelas', 'Guru Mapel'].includes(user.role) && pre02PrincipalOnlySources.has(sourceGroup)) {
      return false
    }
  }
  return roles.includes(user.role)
}

function visiblePre02(user: Principal, col: string, data: RecordData, legacyUsername: string): boolean {
  if (!user.approved) return false
  if (user.admin) return true
  if (data.isTestScope === true) return false
  if (col === 'pre02_manifests') return false
  const npsn = data.npsn
  if (typeof npsn !== 'string' || !npsn || !canRead(user, npsn)) return false
  if (col === 'pre02_review_queue') return user.role === 'Kepala Sekolah'
  if (col === 'pre02_student_placements') {
    if (data.needsReview === true) return user.role === 'Kepala Sekolah'
    return true
  }
  if (col === 'pre02_daily_activity') {
    if (user.role === 'Kepala Sekolah' || user.role === 'Pengawas') return true
    return ['Guru Kelas', 'Guru Mapel'].includes(user.role) &&
      matchesActor(user, legacyUsername, data.actorKey, data.actorUid)
  }
  if (col === 'pre02_deletion_history') {
    if (user.role === 'Kepala Sekolah') return true
    return ['Guru Kelas', 'Guru Mapel'].includes(user.role) &&
      matchesActor(user, legacyUsername, data.deletedBy)
  }
  if (col === 'pre02_source_records' || col === 'pre02_source_chunks') {
    const group = typeof data.sourceGroup === 'string' ? data.sourceGroup : ''
    if (!group || pre02AdminOnlySources.has(group)) return false
    if (user.role === 'Pengawas' && pre02PengawasExcludedSources.has(group)) return false
    if (['Guru Kelas', 'Guru Mapel'].includes(user.role) && pre02PrincipalOnlySources.has(group)) return false
    return true
  }
  return false
}

function visible(user:Principal, col:string, data:RecordData, legacyUsername = '') {
  if (pre02.has(col)) return visiblePre02(user, col, data, legacyUsername)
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
  if (col === 'student_faces' && data.consentGiven !== true) return false
  return matchesAssignment(user, col, data)
}

function visibleMessage(user:Principal, data:RecordData) {
  if (user.admin) return true
  const own = [data.uid, data.senderUid, data.ownerUid, data.createdBy].includes(user.uid)
  if (own && (!data.npsn || canRead(user, data.npsn))) return true
  return canRead(user, data.npsn)
}

async function listSchool(db:DB, user:Principal, col:string, q:RecordData, query:{
  limit:number
  dummy?: boolean
  order?: string
  dir: 'asc' | 'desc'
}) {
  if (!q.npsn && user.role === 'Pengawas') {
    if (!user.schools.length) return [] as DbRow[]
    const readable = user.schools.filter(npsn => canRead(user, npsn))
    const collected: DbRow[] = []
    const batchSize = 30
    for (let offset = 0; offset < readable.length; offset += batchSize) {
      const batch = readable.slice(offset, offset + batchSize)
      const rows = batch.length === 1
        ? await db.list(col, { ...query, npsn: batch[0] })
        : await db.list(col, { ...query, npsnIn: batch, limit: 1500 })
      collected.push(...rows)
      if (collected.length >= query.limit) break
    }
    return collected.slice(0, query.limit)
  }
  const npsn = q.npsn ?? user.npsn
  if (typeof npsn !== 'string' || !canRead(user, npsn)) return null
  return db.list(col, { ...query, npsn })
}

async function list(db:DB, user:Principal, q:RecordData, legacyUsername: string) {
  const col = q.collection
  if (!user.approved || typeof col !== 'string' ||
      !(school.has(col) || central.has(col) || pre02.has(col) || col === 'users' || col === messages)) return denied()
  if (!user.admin && (col === 'users' || q.dummy)) return denied()
  const limit = Number(q.limit ?? 500)
  if (!Number.isInteger(limit) || limit < 1 || limit > 1500) return bad()
  if (q.order !== undefined && !fields.has(String(q.order))) return bad()

  if (pre02.has(col)) {
    const sourceGroup = q.sourceGroup !== undefined ? String(q.sourceGroup) : undefined
    const parentId = q.parentId !== undefined ? String(q.parentId) : undefined
    const actorKey = q.actorKey !== undefined ? String(q.actorKey) : undefined
    if ((sourceGroup !== undefined && !validId(sourceGroup)) ||
        (parentId !== undefined && !validId(parentId)) ||
        (actorKey !== undefined && !validId(actorKey))) return bad()
    if (!canQueryPre02Collection(user, col, sourceGroup)) return denied()
    if (!user.admin) {
      const query = {
        limit,
        sourceGroup,
        parentId,
        actorKey,
        order: typeof q.order === 'string' ? q.order : undefined,
        dir: q.dir === 'desc' ? 'desc' as const : 'asc' as const,
      }
      const rows = await listSchool(db, user, col, q, query)
      if (!rows) return denied()
      return ok(rows.filter(r => visiblePre02(user, col, r.data, legacyUsername)).map(r => ({ id: r.id, data: r.data })))
    }
    const adminNpsn = typeof q.npsn === 'string' && q.npsn ? q.npsn : undefined
    if (q.npsn !== undefined && !adminNpsn) return bad()
    const rows = await db.list(col, {
      limit,
      npsn: adminNpsn,
      sourceGroup,
      parentId,
      actorKey,
      order: typeof q.order === 'string' ? q.order : undefined,
      dir: q.dir === 'desc' ? 'desc' : 'asc',
    })
    return ok(rows.map(r => ({ id: r.id, data: r.data })))
  }

  if (!user.admin && (col === 'notifications_log' || (user.role === 'Pengawas' && ['student_faces','class_books'].includes(col)))) return ok([])
  const query = { limit, dummy: q.dummy === true ? true : undefined,
    order: typeof q.order === 'string' ? q.order : undefined, dir: q.dir === 'desc' ? 'desc' as const : 'asc' as const }
  let rows: DbRow[]
  if (col === messages) {
    if (user.admin) {
      const adminNpsn = typeof q.npsn === 'string' && q.npsn ? q.npsn : undefined
      if (q.npsn !== undefined && q.npsn !== '' && !adminNpsn) return bad()
      rows = await db.list(col, { ...query, npsn: adminNpsn })
    } else {
      const scoped = await listSchool(db, user, col, q, query)
      if (!scoped) return denied()
      rows = scoped
    }
    return ok(rows.filter(r => visibleMessage(user, r.data)).map(r => ({ id: r.id, data: r.data })))
  }
  if (school.has(col) && (q.npsn || !user.admin)) {
    const scoped = await listSchool(db, user, col, q, query)
    if (!scoped) return denied()
    rows = scoped
  } else rows = await db.list(col,query)
  return ok(rows.filter(r => visible(user,col,r.data,legacyUsername)).map(r => ({id:r.id,data:col === 'users' ? cleanUser(r.data) : r.data})))
}

async function readExisting(db:DB, collection:string, id:string, cache?: Map<string, DbRow | null>) {
  const key = collection + '/' + id
  if (cache?.has(key)) return cache.get(key) ?? null
  const row = await db.get(collection, id)
  cache?.set(key, row)
  return row
}

async function preloadExisting(db:DB, items: unknown[]) {
  const cache = new Map<string, DbRow | null>()
  const grouped = new Map<string, string[]>()
  let reads = 0
  for (const item of items) {
    if (!object(item)) continue
    const { collection:col, id, op } = item
    if (typeof col !== 'string' || !validId(id) || op === 'create') continue
    reads++
    const ids = grouped.get(col) ?? []
    if (!ids.includes(id)) ids.push(id)
    grouped.set(col, ids)
  }
  if (reads < 2) return cache
  for (const [col, ids] of grouped) {
    const rows = ids.length > 1 && typeof db.getMany === 'function'
      ? await db.getMany(col, ids)
      : await Promise.all(ids.map(id => db.get(col, id)))
    ids.forEach((id, index) => cache.set(col + '/' + id, rows[index] ?? null))
  }
  return cache
}

async function authorizeChange(user: Principal, input: RecordData, db:DB, cache?: Map<string, DbRow | null>): Promise<Change | null> {
  const {collection:col, id, op} = input
  if (typeof col !== 'string' || !validId(id) || typeof op !== 'string' || !ops.includes(op)) return null
  if (!school.has(col) && !central.has(col) && !['users','fcm_tokens',messages].includes(col)) return null
  if (!user.approved && !(col === 'users' && id === user.uid)) return null
  const deleting = op === 'delete'
  if (!deleting && !object(input.data)) return null
  const data:RecordData = deleting ? {} : {...input.data as RecordData}
  if (['geminiApiKey','apiKey','private_key','password','__proto__','constructor','prototype'].some(k => Object.hasOwn(data,k))) return null
  if (!user.admin && data.isDummy) return null
  if (!user.admin && (col === 'notifications_log' || col === 'changelog_entries')) return null
  if (!user.admin && col === 'announcements' && user.role !== 'Kepala Sekolah') return null
  if (!user.admin && col === messages && op !== 'create') return null
  if (!user.admin && school.has(col) && !roles.slice(0,3).includes(user.role)) return null
  if (!user.admin && op === 'create' && !school.has(col) && col !== 'announcements' && col !== messages) return null
  const old = op === 'create' ? null : await readExisting(db, col, id, cache)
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
        if (user.role === 'Pengawas' && 'kecamatan' in data) {
          if (!sameLabel(assigned(data.kecamatan), assigned(old.data.kecamatan))) return null
          delete data.kecamatan
        }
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
      if (col === messages) {
        if (['uid','senderUid','ownerUid','createdBy'].some(k => k in data && data[k] !== user.uid)) return null
        if (['balasan','reply'].some(k => k in data && data[k])) return null
        data.uid = user.uid
        data.senderUid = user.uid
        data.createdBy = user.uid
      }
      if (col === 'student_faces' && (data.studentId !== id || data.consentGiven !== true)) return null
      if ('createdBy' in data) data.createdBy = old?.data.createdBy ?? user.uid
      if ('updatedBy' in data) data.updatedBy = user.uid
    }
    if (school.has(col) && !matchesAssignment(user, col, { ...(old?.data ?? {}), ...data })) return null
  }
  return {collection:col,id,op:old ? op as Change['op'] : 'create',
    ...(old ? {version:old.version} : {}), ...(deleting ? {} : {data})}
}

export async function schoolData(body:unknown, user:Principal, db:DB, profile:DbRow|null, bootstrap:DbRow|null) {
  if (!object(body)) return bad()
  const legacyUsername = legacyUsernameOf(profile)
  if (body.action === 'get') {
    if (body.collection === 'users' && body.id === user.uid) {
      return ok(profile ? [{id:user.uid, data:cleanUser(profile.data)}] : [])
    }
    if (body.collection === 'system_config' && body.id === 'bootstrap') {
      if (!bootstrap) return ok([])
      const data: RecordData = { superAdminUid: bootstrap.data.superAdminUid }
      if (user.admin) data.superAdminEmail = bootstrap.data.superAdminEmail
      return ok([{ id: 'bootstrap', data }])
    }
    if (typeof body.collection === 'string' && pre02.has(body.collection)) {
      if (!validId(body.id)) return bad()
      if (!canQueryPre02Collection(user, body.collection)) return denied()
      const row = await db.get(body.collection, body.id)
      if (!row) return user.admin ? ok([]) : denied()
      if (!visiblePre02(user, body.collection, row.data, legacyUsername)) return denied()
      return ok([{ id: row.id, data: row.data }])
    }
    return denied()
  }
  if (body.action === 'list') return list(db,user,body,legacyUsername)
  if (body.action !== 'commit' || !Array.isArray(body.changes) || body.changes.length < 1 || body.changes.length > 500) return bad()
  if (body.changes.length > 2 && !user.admin) return denied()
  const cache = await preloadExisting(db, body.changes)
  const changes:Change[] = []
  for (const item of body.changes) {
    if (!object(item)) return bad()
    const change = await authorizeChange(user,item,db,cache)
    if (!change) return denied()
    changes.push(change)
  }
  await db.commit(changes)
  return ok([])
}
