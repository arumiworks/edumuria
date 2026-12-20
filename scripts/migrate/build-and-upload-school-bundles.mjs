import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { deepRebrand, rebrandText, sanitizeDocId } from './firebase-rest.mjs'

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const WORKSPACE_ROOT = path.resolve(ROOT, '..')
const DATA_ROOT = path.join(WORKSPACE_ROOT, 'edunexa-clone-data', 'data')
const MAP_PATH = path.join(WORKSPACE_ROOT, 'institution-npsn-map.json')

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const SKIP_INDEX = args.includes('--skip-index')
const BUCKET =
  args.find((a) => a.startsWith('--bucket='))?.slice('--bucket='.length) || 'edumuria-assets'
const ACCOUNT_ID =
  args.find((a) => a.startsWith('--account='))?.slice('--account='.length) ||
  process.env.CLOUDFLARE_ACCOUNT_ID ||
  '2fa468b852e6e4e75dc39efecc4638d9'
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || ''
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || ''
const USE_S3 = Boolean(R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY)
const CONCURRENCY = Number(
  args.find((a) => a.startsWith('--concurrency='))?.split('=')[1] || (USE_S3 ? 32 : 5),
)
const MAX_RPS = Number(
  args.find((a) => a.startsWith('--rps='))?.split('=')[1] || (USE_S3 ? 0 : 4.5),
)

const SKIP_TEST_IDS = new Set(['sd-endunexa', 'sdcoba', 'test', 'user'])

// ---------- R2 Uploader (S3 SigV4 or Cloudflare REST via Wrangler OAuth) ----------
let currentToken = ''
let refreshingPromise = null
let nextSlotTime = 0
let globalCooldownUntil = 0

async function paceRequest() {
  const now = Date.now()
  if (globalCooldownUntil > now) {
    await new Promise((r) => setTimeout(r, globalCooldownUntil - now))
  }
  if (MAX_RPS <= 0) return
  const intervalMs = Math.ceil(1000 / MAX_RPS)
  const scheduled = Math.max(Date.now(), nextSlotTime)
  nextSlotTime = scheduled + intervalMs
  const wait = scheduled - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
}

function readWranglerOAuthToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN
  const candidates = [
    path.join(
      os.homedir(),
      'AppData',
      'Roaming',
      'xdg.config',
      '.wrangler',
      'config',
      'default.toml',
    ),
    path.join(os.homedir(), '.config', '.wrangler', 'config', 'default.toml'),
  ]
  for (const p of candidates) {
    if (!fs.existsSync(p)) continue
    const txt = fs.readFileSync(p, 'utf8')
    const m = txt.match(/oauth_token\s*=\s*"([^"]+)"/)
    if (m) return m[1]
  }
  throw new Error(
    'Tidak menemukan CLOUDFLARE_API_TOKEN atau token Wrangler lokal. Jalankan npx wrangler login dulu.',
  )
}

async function refreshWranglerToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN
  if (!refreshingPromise) {
    refreshingPromise = Promise.resolve().then(() => {
      try {
        execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['wrangler', 'whoami'], {
          cwd: ROOT,
          stdio: 'ignore',
        })
      } catch {
        // ignore
      }
      currentToken = readWranglerOAuthToken()
      refreshingPromise = null
      return currentToken
    })
  }
  return refreshingPromise
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex')
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest()
}

function encodeS3Path(key) {
  return key
    .split('/')
    .map((seg) =>
      encodeURIComponent(seg).replace(
        /[!'()*]/g,
        (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
      ),
    )
    .join('/')
}

async function putR2ViaS3(objectKey, buffer, contentType, maxRetries = 5) {
  const host = `${ACCOUNT_ID}.r2.cloudflarestorage.com`
  const canonicalUri = `/${encodeURIComponent(BUCKET)}/${encodeS3Path(objectKey)}`
  const url = `https://${host}${canonicalUri}`
  const payloadHash = sha256Hex(buffer)

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const now = new Date()
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
    const dateStamp = amzDate.slice(0, 8)
    const canonicalHeaders =
      `content-type:${contentType}\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date'
    const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n')
    const credentialScope = `${dateStamp}/auto/s3/aws4_request`
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n')
    const kDate = hmacSha256(`AWS4${R2_SECRET_ACCESS_KEY}`, dateStamp)
    const kRegion = hmacSha256(kDate, 'auto')
    const kService = hmacSha256(kRegion, 's3')
    const kSigning = hmacSha256(kService, 'aws4_request')
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')
    const authorization = `AWS4-HMAC-SHA256 Credential=${R2_ACCESS_KEY_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`

    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authorization,
      },
      body: buffer,
    })
    if (res.ok) return true
    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, Math.min(15000, 600 * 2 ** attempt)))
      continue
    }
    const errTxt = await res.text().catch(() => '')
    throw new Error(`R2 S3 PUT ${res.status} (${objectKey}): ${errTxt.slice(0, 250)}`)
  }
  return false
}

async function putR2ViaRest(objectKey, buffer, contentType, maxRetries = 6) {
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/')
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/r2/buckets/${encodeURIComponent(BUCKET)}/objects/${encodedKey}`
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    await paceRequest()
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${currentToken}`,
        'Content-Type': contentType,
      },
      body: buffer,
    })
    if (res.ok) return true
    if (res.status === 401 && attempt < maxRetries) {
      await refreshWranglerToken()
      continue
    }
    if (res.status === 429 && attempt < maxRetries) {
      const retryAfterSec = Number(res.headers.get('retry-after') || 15)
      globalCooldownUntil = Math.max(globalCooldownUntil, Date.now() + retryAfterSec * 1000)
      await new Promise((r) => setTimeout(r, retryAfterSec * 1000))
      continue
    }
    if (res.status >= 500 && attempt < maxRetries) {
      await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** attempt)))
      continue
    }
    const errTxt = await res.text().catch(() => '')
    throw new Error(`R2 PUT ${res.status} (${objectKey}): ${errTxt.slice(0, 250)}`)
  }
  return false
}

async function putR2Object(objectKey, buffer, contentType) {
  return USE_S3
    ? putR2ViaS3(objectKey, buffer, contentType)
    : putR2ViaRest(objectKey, buffer, contentType)
}

async function runPool(items, concurrency, fn) {
  let idx = 0
  async function worker() {
    while (idx < items.length) {
      const i = idx++
      await fn(items[i], i)
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length || 1) }, () => worker()),
  )
}

// ---------- Helpers ----------
function readJson(relPath) {
  const full = path.join(DATA_ROOT, relPath)
  if (!fs.existsSync(full)) return null
  return JSON.parse(fs.readFileSync(full, 'utf8'))
}

function toIsoDate(val) {
  if (!val) return new Date().toISOString()
  if (typeof val === 'number') {
    const d = new Date(val > 1e12 ? val : val * 1000)
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
  }
  const d = new Date(String(val))
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

function minutesToHHMM(mins) {
  const m = Number(mins)
  if (!Number.isFinite(m) || m < 0) return ''
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

function normalizeGender(jk) {
  const s = String(jk || '').trim().toUpperCase()
  if (s === 'P' || s.startsWith('PEREMPUAN') || s === 'W' || s === 'F') return 'P'
  return 'L'
}

function normalizeClassLevel(raw) {
  const s = String(raw || '').trim()
  if (!s) return 'Kelas 1'
  return s.slice(0, 40)
}

function normalizeHari(raw) {
  const s = String(raw || '').trim().toLowerCase()
  if (s.startsWith('sen')) return 'Senin'
  if (s.startsWith('sel')) return 'Selasa'
  if (s.startsWith('rab')) return 'Rabu'
  if (s.startsWith('kam')) return 'Kamis'
  if (s.startsWith('jum')) return 'Jumat'
  if (s.startsWith('sab')) return 'Sabtu'
  return 'Senin'
}

function normalizeAttendanceStatus(code) {
  const s = String(code || '').trim().toUpperCase()
  if (s === 'H' || s === 'HADIR') return 'Hadir'
  if (s === 'S' || s === 'SAKIT') return 'Sakit'
  if (s === 'I' || s === 'IZIN') return 'Izin'
  if (s === 'A' || s === 'ALPA' || s === 'ALPHA') return 'Alpa'
  return null
}

function computeFinalGrade({ formatif, sumatif, pts, pas }) {
  const avg = Math.round(formatif * 0.25 + sumatif * 0.25 + pts * 0.25 + pas * 0.25)
  const predikat = avg >= 90 ? 'A' : avg >= 80 ? 'B' : avg >= 70 ? 'C' : 'D'
  return { nilaiAkhir: avg, predikat }
}

function resolveSchool(instMap, instId, fallbackName = '') {
  const id = String(instId || '').trim()
  if (!id || SKIP_TEST_IDS.has(id)) return null
  if (instMap[id]) return instMap[id]
  return {
    institutionId: id,
    npsn: id === 'edunexa' ? 'edumuria-demo' : id,
    nama: rebrandText(fallbackName || id),
    bentuk: 'SD',
    status: 'Negeri',
    kabupaten: '',
    kecamatan: '',
    desa: '',
    kode_pos: '',
    alamat: '',
  }
}

function getOrCreateSchoolBucket(buckets, school) {
  const key = sanitizeDocId(school.npsn)
  if (!buckets.has(key)) {
    buckets.set(key, {
      npsn: school.npsn,
      safeNpsn: key,
      school,
      core: {
        version: 1,
        generatedAt: new Date().toISOString(),
        npsn: school.npsn,
        institution: null,
        students: [],
        schedules: [],
        attendance: [],
        journals: [],
        bookEntries: [],
        grades: [],
        formativeGrades: [],
        kaldikEvents: [],
        announcements: [],
        moduleCounts: { rpm: 0, soal: 0 },
      },
      archive: {
        version: 1,
        generatedAt: new Date().toISOString(),
        npsn: school.npsn,
        institution: null,
        members: [],
        aktivasiGuru: [],
        pengesahanDokumen: [],
        principalRecords: [],
        supervisionPrograms: [],
        supervisionAssessments: [],
        cocurricularPlans: [],
        schoolAssets: [],
        dailyActivity: {
          totalRecords: 0,
          totalDays: 0,
          byTeacher: [],
          recentDays: [],
        },
        transferRequests: [],
        adminMessages: [],
      },
      _seenStudentIds: new Set(),
      _seenScheduleKeys: new Set(),
      _attendanceMap: new Map(),
      _seenJournalIds: new Set(),
      _seenBookIds: new Set(),
      _gradeMap: new Map(),
      _formativeMap: new Map(),
      _seenKaldikKeys: new Set(),
      _hasInstKaldik: false,
    })
  }
  return buckets.get(key)
}

async function main() {
  console.log('Memuat sumber data OPENCODE...')
  const instMap = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const buckets = new Map()
  const nowIso = new Date().toISOString()

  // Build username -> institutionId lookup from users_tanpa_kredensial
  const usersRaw = readJson('rtdb/users_tanpa_kredensial.json') || {}
  const userInstByUsername = new Map()
  const userNameByUsername = new Map()
  for (const [uname, u] of Object.entries(usersRaw)) {
    if (u?.institutionId) userInstByUsername.set(uname, String(u.institutionId).trim())
    const display = rebrandText(String(u?.fullName || u?.profile?.guru || uname).trim())
    userNameByUsername.set(uname, display)
  }

  // 1. Institutions + Logos + Members
  const rtdbInst = readJson('rtdb/rtdb_institutions.json') || {}
  const rtdbMembers = readJson('rtdb/rtdb_institution_members.json') || {}
  for (const [instId, raw] of Object.entries(rtdbInst)) {
    const school = resolveSchool(instMap, instId, raw?.name)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const sp = raw?.schoolProfile || {}
    const hasLogo = Boolean(sp.logoSekolah)
    const instSummary = {
      npsn: school.npsn,
      sourceInstitutionId: rebrandText(instId),
      nama: school.nama,
      bentuk: school.bentuk || 'SD',
      status: school.status || 'Negeri',
      kabupaten: school.kabupaten || '',
      kecamatan: school.kecamatan || '',
      desa: school.desa || '',
      kodePos: school.kode_pos || '',
      alamat: school.alamat || '',
      emailSekolah: String(sp.emailSekolah || '').trim(),
      namaDinas: rebrandText(String(sp.namaDinas || '').trim()),
      hasLogo,
      logoUrl: hasLogo ? `/api/storage/school_logos/${b.safeNpsn}.png` : '',
      verifiedByPrincipal: Boolean(sp.verifiedByPrincipal),
      classCount: raw?.classes ? Object.keys(raw.classes).length : 0,
      classes: raw?.classes ? deepRebrand(raw.classes) : {},
    }
    b.core.institution = instSummary
    b.archive.institution = instSummary

    const membersObj = rtdbMembers[instId] || {}
    b.archive.members = Object.entries(membersObj).map(([uname, m]) => ({
      username: uname,
      fullName: rebrandText(String(m?.fullName || uname)),
      role: String(m?.role || 'Guru Umum'),
      active: m?.active !== false,
      className: String(m?.className || m?.profileSummary?.kelasDisplay || ''),
      nip: String(m?.nip || m?.nipGuru || m?.profileSummary?.nipGuru || ''),
      academicYear: String(m?.academicYear || '2026/2027'),
    }))
  }

  // 2. Students (from class_rosters.json) + build exact legacyId -> student mapping
  const rosters = readJson('firestore/class_rosters.json') || []
  const studentByInstLegacy = new Map() // instId::legacyId -> { id, nis, nama, kelas, npsn }
  const studentByNpsnLegacy = new Map() // npsn::legacyId -> { id, nis, nama, kelas, npsn }

  for (const r of rosters) {
    const school = resolveSchool(instMap, r.institutionId, r.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const kelas = normalizeClassLevel(r.className || r.classLevel || r.classId)
    const list = Array.isArray(r.students) ? r.students : []
    list.forEach((st, idx) => {
      const nama = rebrandText(String(st.nama || '').trim()).slice(0, 120)
      if (nama.length < 2) return
      let nis = String(st.nis || st.nisn || '').trim().slice(0, 30)
      if (nis.length < 2) nis = `EM${String(st.no || idx + 1).padStart(4, '0')}`
      const rawDocKey = `${school.npsn}__${r.classId || kelas}__${st.id || nis || idx}`
      const docId = sanitizeDocId(`stu_${rawDocKey}`)
      if (st.id) {
        const ref = { id: docId, nis, nama, kelas, npsn: school.npsn }
        studentByInstLegacy.set(`${r.institutionId}::${st.id}`, ref)
        studentByNpsnLegacy.set(`${school.npsn}::${st.id}`, ref)
      }
      if (b._seenStudentIds.has(docId)) return
      b._seenStudentIds.add(docId)
      b.core.students.push({
        id: docId,
        nis,
        nisn: String(st.nisn || '').trim(),
        nama,
        kelas,
        jenisKelamin: normalizeGender(st.jk),
        tanggalLahir: String(st.tglahir || '').trim(),
        namaWali: String(st.ayah || st.ibu || '').trim(),
        telepon: String(st.hp || '').trim(),
        alamat: String(st.alamat || '').trim(),
        status: st.active === false ? 'Pindah' : 'Aktif',
        npsn: school.npsn,
        namaSekolah: school.nama,
        photoUrl: '',
        isDummy: false,
        createdBy: 'edumuria-import',
        createdAt: toIsoDate(st.importedAt || r._createTime || nowIso),
        updatedAt: toIsoDate(r._updateTime || nowIso),
      })
    })
  }

  function lookupStudent(instId, npsn, legacyId) {
    if (!legacyId) return null
    return (
      studentByInstLegacy.get(`${instId}::${legacyId}`) ||
      studentByNpsnLegacy.get(`${npsn}::${legacyId}`) ||
      null
    )
  }

  // 3. Class Schedules: institution_jadwal_mapel.json
  const instJadwals = readJson('firestore/institution_jadwal_mapel.json') || []
  for (const j of instJadwals) {
    const school = resolveSchool(instMap, j.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const classes = j.classes || {}
    for (const [classKey, cData] of Object.entries(classes)) {
      const kelas = classKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      const slots = Array.isArray(cData?.slots) ? cData.slots : []
      slots.forEach((slot, idx) => {
        const hari = normalizeHari(slot.d)
        const waktu =
          slot.s != null && slot.e != null
            ? `${minutesToHHMM(slot.s)} - ${minutesToHHMM(slot.e)}`
            : ''
        const mapel = rebrandText(String(slot.m || 'Umum').trim())
        const dedupKey = `${kelas.toLowerCase()}|${hari}|${waktu}|${mapel.toLowerCase()}`
        if (b._seenScheduleKeys.has(dedupKey)) return
        b._seenScheduleKeys.add(dedupKey)
        const rawGuru = String(slot.k || '').replace(/^[um]:/, '')
        b.core.schedules.push({
          id: sanitizeDocId(`sch_${school.npsn}_${classKey}_${idx}`),
          hari,
          jamKe: String(idx + 1),
          waktu,
          kelas,
          mapel,
          guru: userNameByUsername.get(rawGuru) || rawGuru,
          ruang: kelas,
          npsn: school.npsn,
          isDummy: false,
          createdBy: 'edumuria-import',
          createdAt: toIsoDate(j._createTime || nowIso),
        })
      })
    }
  }

  // 4. kelas_admin.json -> jadwal, piket, nilai/nilaiSemesters, keuanganJenis map, mutations
  console.log('Memproses kelas_admin.json (109 MB)...')
  const kelasAdmins = readJson('firestore/kelas_admin.json') || []
  const keuanganJenisByParent = new Map() // parentDocId -> Map(jenisId -> nama)

  for (const ka of kelasAdmins) {
    const school = resolveSchool(instMap, ka.institutionId, ka.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const kelas = normalizeClassLevel(ka.className || ka.classLevel || ka.classId)
    const teacherName = rebrandText(String(ka.ownerName || ka.createdBy || 'Guru').trim())

    // Save keuanganJenis mapping for kelas_admin_sections.keuanganLain
    if (Array.isArray(ka.keuanganJenis) && ka.keuanganJenis.length > 0) {
      const m = new Map()
      for (const kj of ka.keuanganJenis) {
        if (kj?.id && kj?.nama) m.set(String(kj.id), rebrandText(String(kj.nama)))
      }
      keuanganJenisByParent.set(ka._id, m)
    }

    // 4a. Jadwal per kelas
    if (Array.isArray(ka.jadwal)) {
      ka.jadwal.forEach((slot, idx) => {
        const mapel = rebrandText(String(slot.mapel || '').trim())
        if (!mapel) return
        const hari = normalizeHari(slot.hari)
        const waktu = String(slot.jam || slot.waktu || '').trim()
        const dedupKey = `${kelas.toLowerCase()}|${hari}|${waktu}|${mapel.toLowerCase()}`
        if (b._seenScheduleKeys.has(dedupKey)) return
        b._seenScheduleKeys.add(dedupKey)
        b.core.schedules.push({
          id: sanitizeDocId(`schka_${ka._id}_${slot.id || idx}`),
          hari,
          jamKe: String(idx + 1),
          waktu,
          kelas,
          mapel,
          guru: teacherName,
          ruang: kelas,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(ka.createdBy || 'edumuria-import'),
          createdAt: toIsoDate(ka._createTime || nowIso),
        })
      })
    }

    // 4b. Piket Kelas -> class_books (bookType: 'piket')
    if (ka.piket && typeof ka.piket === 'object' && !Array.isArray(ka.piket)) {
      for (const [rawHari, stuIds] of Object.entries(ka.piket)) {
        if (!Array.isArray(stuIds) || stuIds.length === 0) continue
        const hari = normalizeHari(rawHari)
        const names = stuIds.map((sid) => {
          const found = lookupStudent(ka.institutionId, school.npsn, sid)
          return found ? found.nama : String(sid)
        })
        const docId = sanitizeDocId(`piket_${ka._id}_${hari}`)
        if (b._seenBookIds.has(docId)) continue
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'piket',
          tanggal: toIsoDate(ka._updateTime || ka._createTime || nowIso).slice(0, 10),
          kelas,
          judul: `Regu Piket ${hari} — ${kelas}`,
          subjek: names.join(', '),
          kategori: hari,
          status: 'Aktif',
          detail: `Petugas piket kebersihan ${kelas} hari ${hari} (${names.length} siswa).`,
          tindakLanjut: teacherName,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(ka.createdBy || 'edumuria-import'),
          createdAt: toIsoDate(ka._updateTime || nowIso),
        })
      }
    }

    // 4c. Grades & Formative Grades (nilaiSemesters / nilai)
    const semContainer =
      ka.nilaiSemesters && typeof ka.nilaiSemesters === 'object' && Object.keys(ka.nilaiSemesters).length > 0
        ? ka.nilaiSemesters
        : ka.nilai && typeof ka.nilai === 'object'
          ? { semester_1: ka.nilai }
          : {}

    for (const [semKey, mapelMap] of Object.entries(semContainer)) {
      if (!mapelMap || typeof mapelMap !== 'object') continue
      const semester = /2|genap/i.test(semKey) ? 'Genap' : 'Ganjil'
      for (const [rawMapel, stuMap] of Object.entries(mapelMap)) {
        if (!stuMap || typeof stuMap !== 'object') continue
        const mapel = rebrandText(String(rawMapel).trim())
        if (!mapel) continue
        const safeMapel = mapel.toLowerCase().replace(/[^a-z0-9_-]/g, '_')

        for (const [legacyStuId, scoreObj] of Object.entries(stuMap)) {
          if (!scoreObj || typeof scoreObj !== 'object') continue
          const stu = lookupStudent(ka.institutionId, school.npsn, legacyStuId)
          const studentId = stu ? stu.id : sanitizeDocId(`stu_${school.npsn}_${legacyStuId}`)
          const nis = stu ? stu.nis : legacyStuId
          const namaSiswa = stu ? stu.nama : legacyStuId
          const stuKelas = stu ? stu.kelas : kelas

          // Collect TP1..TP8 formative scores
          const tpVals = []
          for (let tp = 1; tp <= 8; tp++) {
            const code = `TP${tp}`
            const rawVal =
              typeof scoreObj[code] === 'number'
                ? scoreObj[code]
                : typeof scoreObj[`${code}_magic`] === 'number'
                  ? scoreObj[`${code}_magic`]
                  : null
            if (rawVal === null || !Number.isFinite(rawVal)) continue
            const nilai = Math.max(0, Math.min(100, Math.round(rawVal)))
            tpVals.push(nilai)
            const fDocId = `${studentId}__${safeMapel}__${semester.toLowerCase()}__${code.toLowerCase()}`
            b._formativeMap.set(fDocId, {
              id: fDocId,
              studentId,
              nis,
              namaSiswa,
              kelas: stuKelas,
              mapel,
              semester,
              targetKode: code,
              materi: `${mapel} ${code}`,
              nilai,
              kktp: 75,
              catatan: '',
              tuntas: nilai >= 75,
              npsn: school.npsn,
              isDummy: false,
              updatedBy: String(ka.createdBy || 'edumuria-import'),
              updatedAt: toIsoDate(ka._updateTime || nowIso),
            })
          }

          // Collect Sumatif (STS/PTS, SAS/PAS)
          const ptsRaw =
            typeof scoreObj.STS === 'number'
              ? scoreObj.STS
              : typeof scoreObj.PTS === 'number'
                ? scoreObj.PTS
                : typeof scoreObj.STS_magic === 'number'
                  ? scoreObj.STS_magic
                  : null
          const pasRaw =
            typeof scoreObj.SAS === 'number'
              ? scoreObj.SAS
              : typeof scoreObj.PAS === 'number'
                ? scoreObj.PAS
                : typeof scoreObj.SAS_magic === 'number'
                  ? scoreObj.SAS_magic
                  : null

          if (ptsRaw !== null || pasRaw !== null || tpVals.length > 0) {
            const formatif =
              tpVals.length > 0
                ? Math.round(tpVals.reduce((a, c) => a + c, 0) / tpVals.length)
                : ptsRaw !== null
                  ? Math.round(ptsRaw)
                  : Math.round(pasRaw || 0)
            const sumatif = formatif
            const pts = ptsRaw !== null ? Math.max(0, Math.min(100, Math.round(ptsRaw))) : formatif
            const pas = pasRaw !== null ? Math.max(0, Math.min(100, Math.round(pasRaw))) : pts
            const { nilaiAkhir, predikat } = computeFinalGrade({ formatif, sumatif, pts, pas })
            const gDocId = `${studentId}__${safeMapel}__${semester.toLowerCase()}`
            b._gradeMap.set(gDocId, {
              id: gDocId,
              studentId,
              nis,
              namaSiswa,
              kelas: stuKelas,
              mapel,
              semester,
              formatif,
              sumatif,
              pts,
              pas,
              nilaiAkhir,
              predikat,
              npsn: school.npsn,
              isDummy: false,
              updatedBy: String(ka.createdBy || 'edumuria-import'),
              updatedAt: toIsoDate(ka._updateTime || nowIso),
            })
          }
        }
      }
    }

    // 4d. Mutations inside kelas_admin (if any)
    if (Array.isArray(ka.mutations)) {
      ka.mutations.forEach((m, idx) => {
        const docId = sanitizeDocId(`mutka_${ka._id}_${m.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'mutasi',
          tanggal: String(m.effectiveDate || m.tgl || '').trim() || toIsoDate(ka._updateTime).slice(0, 10),
          kelas,
          judul: rebrandText(`Mutasi: ${m.type || 'Perubahan Kelas'}`),
          subjek: String(m.studentName || m.nama || ''),
          kategori: m.type === 'masuk' ? 'Mutasi Masuk' : 'Mutasi Keluar',
          status: 'Lengkap',
          detail: rebrandText(String(m.note || m.ket || '')),
          tindakLanjut: teacherName,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(ka.createdBy || 'edumuria-import'),
          createdAt: toIsoDate(m.createdAt || ka._updateTime || nowIso),
        })
      })
    }
  }

  // 5. kelas_admin_sections.json -> attendance, journals, refleksi, keuangan, anekdot, bimbingan, prestasi, asesmen_awal, tamu/humas, schoolActivities
  console.log('Memproses kelas_admin_sections.json (186 MB)...')
  const sections = readJson('firestore/kelas_admin_sections.json') || []

  for (const sec of sections) {
    const school = resolveSchool(instMap, sec.institutionId, sec.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const kelas = normalizeClassLevel(sec.className || sec.classLevel || sec.classId)
    const safeKelas = kelas.replace(/[^a-zA-Z0-9_-]/g, '_')
    const teacherName = rebrandText(String(sec.ownerName || sec.createdBy || 'Guru').trim())

    // 5a. Attendance (absensi[])
    if (Array.isArray(sec.absensi)) {
      for (const rec of sec.absensi) {
        const tgl = String(rec.tgl || rec.date || '').trim().slice(0, 10)
        if (!tgl || !rec.data || typeof rec.data !== 'object') continue
        const docId = `${school.npsn}__${tgl}__${safeKelas}`
        let existing = b._attendanceMap.get(docId)
        if (!existing) {
          existing = {
            id: docId,
            tanggal: tgl,
            kelas,
            npsn: school.npsn,
            entries: {},
            isDummy: false,
            updatedBy: String(sec.createdBy || teacherName),
            updatedAt: toIsoDate(sec._updateTime || nowIso),
          }
          b._attendanceMap.set(docId, existing)
        }
        for (const [legacyStuId, rawSt] of Object.entries(rec.data)) {
          const st = normalizeAttendanceStatus(rawSt)
          if (!st) continue
          const stu = lookupStudent(sec.institutionId, school.npsn, legacyStuId)
          const key = stu ? stu.id : legacyStuId
          existing.entries[key] = st
        }
      }
    }

    // 5b. Journals + Refleksi (jurnal[])
    if (Array.isArray(sec.jurnal)) {
      sec.jurnal.forEach((j, idx) => {
        const tanggal = String(j.tgl || '').trim().slice(0, 10)
        const mapel = rebrandText(String(j.mapel || 'Umum').trim())
        const materi = rebrandText(String(j.materi || '').trim())
        const kegiatan = rebrandText(String(j.kegiatan || '').trim())
        const catatan = rebrandText(
          [j.waktu || j.rentangWaktu ? `Waktu: ${j.waktu || j.rentangWaktu}` : '', j.ket || '']
            .filter(Boolean)
            .join(' · '),
        )
        const jId = sanitizeDocId(`jrn_${sec._id}_${j.id || idx}`)
        if (!b._seenJournalIds.has(jId) && (materi || kegiatan || mapel)) {
          b._seenJournalIds.add(jId)
          b.core.journals.push({
            id: jId,
            tanggal,
            kelas: normalizeClassLevel(j.kelas || kelas),
            mapel,
            materi: materi || mapel,
            kegiatan,
            catatan,
            npsn: school.npsn,
            isDummy: false,
            createdBy: String(sec.createdBy || teacherName),
            createdAt: toIsoDate(j.createdAt || sec._updateTime || nowIso),
          })
        }

        // Refleksi Pembelajaran inside jurnal
        if (j.refleksi && typeof j.refleksi === 'object') {
          const rf = j.refleksi
          const detailParts = [
            rf.baik ? `Hal baik: ${rebrandText(String(rf.baik))}` : '',
            rf.perbaiki ? `Perlu perbaikan: ${rebrandText(String(rf.perbaiki))}` : '',
          ].filter(Boolean)
          if (detailParts.length > 0 || rf.tindak) {
            const rId = sanitizeDocId(`ref_${sec._id}_${j.id || idx}`)
            if (!b._seenBookIds.has(rId)) {
              b._seenBookIds.add(rId)
              b.core.bookEntries.push({
                id: rId,
                bookType: 'refleksi',
                tanggal,
                kelas: normalizeClassLevel(j.kelas || kelas),
                judul: materi || mapel || 'Refleksi Pembelajaran',
                subjek: mapel,
                kategori: rf.status === 'confirmed' ? 'Tercapai Penuh' : 'Tercapai Sebagian',
                status: rf.sudut ? rebrandText(String(rf.sudut)) : '',
                detail: detailParts.join('\n'),
                tindakLanjut: rebrandText(String(rf.tindak || '')),
                npsn: school.npsn,
                isDummy: false,
                createdBy: String(sec.createdBy || teacherName),
                createdAt: toIsoDate(rf.at || j.createdAt || sec._updateTime || nowIso),
              })
            }
          }
        }
      })
    }

    // 5c. Keuangan: tabungan[] & keuanganLain[]
    if (Array.isArray(sec.tabungan)) {
      sec.tabungan.forEach((t, idx) => {
        const masuk = Number(t.masuk || 0)
        const keluar = Number(t.keluar || 0)
        const nominal = masuk > 0 ? masuk : keluar
        if (!nominal) return
        const stu = lookupStudent(sec.institutionId, school.npsn, t.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(t.siswa || 'Siswa')
        const docId = sanitizeDocId(`tab_${sec._id}_${t.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'keuangan',
          tanggal: String(t.tgl || '').trim().slice(0, 10),
          kelas,
          judul: masuk > 0 ? 'Setoran Tabungan Siswa' : 'Penarikan Tabungan Siswa',
          subjek: stuLabel,
          kategori: masuk > 0 ? 'Tabungan Setor' : 'Tabungan Tarik',
          status: 'Tunai',
          nominal,
          detail: rebrandText(String(t.ket || '')),
          tindakLanjut: teacherName,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    if (Array.isArray(sec.keuanganLain)) {
      const jenisMap = keuanganJenisByParent.get(sec.parentDocumentId) || new Map()
      sec.keuanganLain.forEach((kl, idx) => {
        const nominal = Number(kl.nominal || 0)
        if (!nominal) return
        const stu = lookupStudent(sec.institutionId, school.npsn, kl.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(kl.siswa || '')
        const jenisNama = jenisMap.get(String(kl.jenisId || '')) || 'Kas Kelas'
        const docId = sanitizeDocId(`keu_${sec._id}_${kl.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'keuangan',
          tanggal: String(kl.tgl || '').trim().slice(0, 10),
          kelas,
          judul: `Pembayaran ${jenisNama}`,
          subjek: stuLabel,
          kategori: 'Kas Masuk',
          status: 'Lunas',
          nominal,
          detail: rebrandText(String(kl.ket || jenisNama)),
          tindakLanjut: teacherName,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5d. Catatan Anekdot (catatan[])
    if (Array.isArray(sec.catatan)) {
      sec.catatan.forEach((c, idx) => {
        const teks = rebrandText(String(c.teks || c.catatan || '').trim())
        if (!teks) return
        const stu = lookupStudent(sec.institutionId, school.npsn, c.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(c.siswa || '')
        const docId = sanitizeDocId(`ank_${sec._id}_${c.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'anekdot',
          tanggal: String(c.tgl || '').trim().slice(0, 10),
          kelas,
          judul: teks.slice(0, 90),
          subjek: stuLabel,
          kategori: 'Sosial Emosional',
          status: 'Tercatat',
          detail: teks,
          tindakLanjut: rebrandText(String(c.tindakLanjut || '')),
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5e. Bimbingan & Konseling (bimbingan[])
    if (Array.isArray(sec.bimbingan)) {
      sec.bimbingan.forEach((bk, idx) => {
        const stu = lookupStudent(sec.institutionId, school.npsn, bk.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(bk.siswa || '')
        const docId = sanitizeDocId(`bk_${sec._id}_${bk.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'bimbingan',
          tanggal: String(bk.tgl || '').trim().slice(0, 10),
          kelas,
          judul: rebrandText(String(bk.permasalahan || bk.topik || 'Bimbingan Siswa').slice(0, 120)),
          subjek: stuLabel,
          kategori: rebrandText(String(bk.layanan || 'Pribadi')),
          status: bk.hasil ? 'Selesai' : 'Dalam Pendampingan',
          detail: rebrandText(
            [
              bk.permasalahan ? `Masalah: ${bk.permasalahan}` : '',
              bk.tindakan ? `Penanganan: ${bk.tindakan}` : '',
              bk.hasil ? `Hasil: ${bk.hasil}` : '',
            ]
              .filter(Boolean)
              .join('\n'),
          ),
          tindakLanjut: rebrandText(String(bk.tindakLanjut || '')),
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5f. Prestasi Siswa (prestasi[])
    if (Array.isArray(sec.prestasi)) {
      sec.prestasi.forEach((p, idx) => {
        const stu = lookupStudent(sec.institutionId, school.npsn, p.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(p.siswa || '')
        const docId = sanitizeDocId(`prs_${sec._id}_${p.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'prestasi',
          tanggal: String(p.tgl || '').trim().slice(0, 10),
          kelas,
          judul: rebrandText([p.nama, p.peringkat].filter(Boolean).join(' — ') || 'Prestasi Siswa'),
          subjek: stuLabel,
          kategori: String(p.tingkat || 'Sekolah'),
          status: String(p.bidang || 'Akademik'),
          detail: rebrandText(String(p.uraian || '')),
          tindakLanjut: teacherName,
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5g. Asesmen Awal (asesmenAwal[])
    if (Array.isArray(sec.asesmenAwal)) {
      sec.asesmenAwal.forEach((a, idx) => {
        const stu = lookupStudent(sec.institutionId, school.npsn, a.siswa)
        const stuLabel = stu ? `${stu.nama} (${stu.nis})` : String(a.siswa || '')
        const docId = sanitizeDocId(`asm_${sec._id}_${a.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: 'asesmen_awal',
          tanggal: String(a.tgl || '').trim().slice(0, 10),
          kelas,
          judul: `Asesmen Awal — ${stu ? stu.nama : kelas}`,
          subjek: stuLabel,
          kategori: String(a.gaya || 'Diagnostik'),
          status: String(a.status || 'Berkembang'),
          detail: rebrandText(
            [
              a.literasi ? `Literasi: ${a.literasi}` : '',
              a.numerasi ? `Numerasi: ${a.numerasi}` : '',
              a.sosial ? `Sosial: ${a.sosial}` : '',
              a.catatan || '',
            ]
              .filter(Boolean)
              .join(' · '),
          ),
          tindakLanjut: rebrandText(String(a.dukungan || '')),
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5h. Buku Humas & Tamu (tamuHumas[])
    if (Array.isArray(sec.tamuHumas)) {
      sec.tamuHumas.forEach((th, idx) => {
        const isHumas = String(th.jenis || '').toLowerCase() === 'humas'
        const docId = sanitizeDocId(`th_${sec._id}_${th.id || idx}`)
        if (b._seenBookIds.has(docId)) return
        b._seenBookIds.add(docId)
        b.core.bookEntries.push({
          id: docId,
          bookType: isHumas ? 'humas' : 'buku_tamu',
          tanggal: String(th.tgl || '').trim().slice(0, 10),
          kelas,
          judul: rebrandText(String(th.uraian || th.keperluan || 'Kegiatan Humas / Tamu').slice(0, 120)),
          subjek: rebrandText(String(th.nama || '')),
          kategori: rebrandText(String(th.pihak || th.bentuk || 'Kemitraan Instansi')),
          status: 'Terlaksana',
          detail: rebrandText(String(th.uraian || '')),
          tindakLanjut: rebrandText(String(th.tindakLanjut || teacherName)),
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || teacherName),
          createdAt: toIsoDate(sec._updateTime || nowIso),
        })
      })
    }

    // 5i. School Activities -> Kaldik
    if (Array.isArray(sec.schoolActivities)) {
      for (const sa of sec.schoolActivities) {
        const awal = String(sa.date || '').trim().slice(0, 10)
        const judul = rebrandText(String(sa.detail || sa.note || '').trim())
        if (!awal || !judul) continue
        const kKey = `${awal}|${judul.toLowerCase()}`
        if (b._seenKaldikKeys.has(kKey)) continue
        b._seenKaldikKeys.add(kKey)
        const jenis = ['holiday', 'pts', 'sas', 'other'].includes(String(sa.activityType))
          ? String(sa.activityType)
          : 'other'
        b.core.kaldikEvents.push({
          id: sanitizeDocId(`kldsa_${school.npsn}_${awal}_${b.core.kaldikEvents.length}`),
          awal,
          akhir: awal,
          judul,
          jenis,
          catatan: rebrandText(String(sa.note || '')),
          npsn: school.npsn,
          isDummy: false,
          createdBy: String(sec.createdBy || 'edumuria-import'),
          createdAt: toIsoDate(sa.createdAt || sec._createTime || nowIso),
        })
      }
    }
  }

  // 6. attendance_history.json fallback (add any date/class not already in kelas_admin_sections)
  const attHist = readJson('firestore/attendance_history.json') || []
  for (const h of attHist) {
    const school = resolveSchool(instMap, h.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const tgl = String(h?.after?.tgl || '').trim().slice(0, 10)
    const rawData = h?.after?.data
    if (!tgl || !rawData || typeof rawData !== 'object') continue
    // Extract class from sectionDocumentId: inst__2026-2027__kelas-3__user__attendance
    const parts = String(h.sectionDocumentId || '').split('__')
    const rawKelas = parts[2]
      ? parts[2].replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Umum'
    const kelas = normalizeClassLevel(rawKelas)
    const safeKelas = kelas.replace(/[^a-zA-Z0-9_-]/g, '_')
    const docId = `${school.npsn}__${tgl}__${safeKelas}`
    if (b._attendanceMap.has(docId)) continue
    const entries = {}
    for (const [legacyStuId, rawSt] of Object.entries(rawData)) {
      const st = normalizeAttendanceStatus(rawSt)
      if (!st) continue
      const stu = lookupStudent(h.institutionId, school.npsn, legacyStuId)
      entries[stu ? stu.id : legacyStuId] = st
    }
    if (Object.keys(entries).length > 0) {
      b._attendanceMap.set(docId, {
        id: docId,
        tanggal: tgl,
        kelas,
        npsn: school.npsn,
        entries,
        isDummy: false,
        updatedBy: String(h.actor || 'edumuria-import'),
        updatedAt: toIsoDate(h.createdAt || h._createTime || nowIso),
      })
    }
  }

  // 7. Standalone Books: class_inventory, school_assets, buku_tamu_sekolah, student_mutations, promotion_plans, institution_notulen
  const inventories = readJson('firestore/class_inventory.json') || []
  for (const inv of inventories) {
    const school = resolveSchool(instMap, inv.institutionId, inv.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const items = Array.isArray(inv.items) ? inv.items : []
    items.forEach((it, idx) => {
      const docId = sanitizeDocId(`inv_${inv._id}_${it.id || idx}`)
      if (b._seenBookIds.has(docId)) return
      b._seenBookIds.add(docId)
      b.core.bookEntries.push({
        id: docId,
        bookType: 'inventaris',
        tanggal: `${it.thn || '2026'}-01-01`,
        kelas: normalizeClassLevel(inv.className || 'Umum'),
        judul: rebrandText(String(it.nama || it.kategori || 'Inventaris')),
        subjek: String(it.sumber || ''),
        kategori: String(it.kondisi || 'Baik'),
        status: String(it.sumber || 'Dana BOS'),
        jumlah: Number(it.jml) || 1,
        detail: rebrandText([it.kategori, it.ket].filter(Boolean).join(' · ')),
        tindakLanjut: '',
        npsn: school.npsn,
        isDummy: false,
        createdBy: 'edumuria-import',
        createdAt: toIsoDate(inv._createTime || nowIso),
      })
    })
  }

  const schoolAssets = readJson('firestore/school_assets.json') || []
  for (const sa of schoolAssets) {
    const school = resolveSchool(instMap, sa.institutionId, sa.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.schoolAssets.push(deepRebrand(sa))
    const items = Array.isArray(sa.items) ? sa.items : []
    items.forEach((it, idx) => {
      const docId = sanitizeDocId(`asset_${sa._id}_${it.id || idx}`)
      if (b._seenBookIds.has(docId)) return
      b._seenBookIds.add(docId)
      b.core.bookEntries.push({
        id: docId,
        bookType: 'inventaris',
        tanggal: `${it.tahun || '2026'}-01-01`,
        kelas: 'Sekolah (BMD)',
        judul: rebrandText(String(it.nama || 'Aset Sekolah')),
        subjek: [it.kode, it.cara].filter(Boolean).join(' · '),
        kategori: String(it.kondisi || 'Baik'),
        status: String(it.cara || 'Dana BOS'),
        jumlah: Number(it.jumlah) || 1,
        nominal: Number(it.nilai) || undefined,
        detail: rebrandText([it.merk, it.spesifikasi, it.ket].filter(Boolean).join(' · ')),
        tindakLanjut: '',
        npsn: school.npsn,
        isDummy: false,
        createdBy: String(sa.createdBy || 'edumuria-import'),
        createdAt: toIsoDate(sa._createTime || nowIso),
      })
    })
  }

  const tamuList = readJson('firestore/buku_tamu_sekolah.json') || []
  for (const t of tamuList) {
    const school = resolveSchool(instMap, t.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const docId = sanitizeDocId(`tamu_${t._id}`)
    if (b._seenBookIds.has(docId)) continue
    b._seenBookIds.add(docId)
    b.core.bookEntries.push({
      id: docId,
      bookType: 'buku_tamu',
      tanggal: String(t.tgl || '').trim().slice(0, 10),
      kelas: normalizeClassLevel(t.kelas || 'Umum'),
      judul: rebrandText(String(t.keperluan || 'Kunjungan Tamu')),
      subjek: rebrandText([t.nama, t.jabatan, t.instansi].filter(Boolean).join(' — ')),
      kategori: String(t.kategori || 'Umum'),
      status: 'Tercatat',
      detail: rebrandText(
        [t.bertemu ? `Bertemu: ${t.bertemu}` : '', t.kesan || '', t.keterangan || '']
          .filter(Boolean)
          .join(' · '),
      ),
      tindakLanjut: String(t.bertemu || ''),
      npsn: school.npsn,
      isDummy: false,
      createdBy: String(t.guruUsername || 'edumuria-import'),
      createdAt: toIsoDate(t._createTime || nowIso),
    })
  }

  const mutations = readJson('firestore/student_mutations.json') || []
  for (const m of mutations) {
    const school = resolveSchool(instMap, m.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const docId = sanitizeDocId(`mut_${m._id}`)
    if (b._seenBookIds.has(docId)) continue
    b._seenBookIds.add(docId)
    b.core.bookEntries.push({
      id: docId,
      bookType: 'mutasi',
      tanggal: String(m.effectiveDate || '').trim().slice(0, 10),
      kelas: normalizeClassLevel(m.fromClass || m.toClass || 'Umum'),
      judul: rebrandText(
        m.toClass ? `Mutasi (${m.type || 'keluar'}) → ${m.toClass}` : `Mutasi: ${m.type || 'Perubahan'}`,
      ),
      subjek: String(m.studentName || ''),
      kategori: m.type === 'masuk' ? 'Mutasi Masuk' : 'Mutasi Keluar',
      status: String(m.savingsAction || 'Lengkap'),
      detail: rebrandText(
        [m.fromClass ? `Dari: ${m.fromClass}` : '', m.toClass ? `Ke: ${m.toClass}` : '', m.note || '']
          .filter(Boolean)
          .join(' · '),
      ),
      tindakLanjut: '',
      npsn: school.npsn,
      isDummy: false,
      createdBy: String(m.createdBy || 'edumuria-import'),
      createdAt: toIsoDate(m._createTime || nowIso),
    })
  }

  const promoPlans = readJson('firestore/promotion_plans.json') || []
  for (const pp of promoPlans) {
    const school = resolveSchool(instMap, pp.institutionId, pp.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const decisions = pp.decisions || {}
    for (const [stuKey, dec] of Object.entries(decisions)) {
      const docId = sanitizeDocId(`promo_${pp._id}_${stuKey}`)
      if (b._seenBookIds.has(docId)) continue
      b._seenBookIds.add(docId)
      const labelStatus =
        dec.status === 'naik'
          ? 'Naik Kelas'
          : dec.status === 'lulus'
            ? 'Lulus'
            : dec.status === 'tinggal'
              ? 'Tinggal Kelas'
              : 'Rencana Kenaikan'
      b.core.bookEntries.push({
        id: docId,
        bookType: 'kenaikan',
        tanggal: toIsoDate(pp.updatedAt || pp._updateTime || nowIso).slice(0, 10),
        kelas: normalizeClassLevel(pp.sourceClass || 'Kelas 1'),
        judul: `${labelStatus} — ${dec.studentName || stuKey}`,
        subjek: `${dec.studentName || stuKey}${dec.studentData?.nis ? ` (NIS ${dec.studentData.nis})` : ''}`,
        kategori: labelStatus,
        status: `${pp.sourceClass || ''} → ${dec.targetClass || '-'}`,
        detail: `Tahun Ajaran ${pp.sourceYear || '2026/2027'} → ${pp.targetYear || '2027/2028'}`,
        tindakLanjut: dec.savingsAction ? `Tabungan: ${dec.savingsAction}` : '',
        npsn: school.npsn,
        isDummy: false,
        createdBy: String(pp.createdBy || 'edumuria-import'),
        createdAt: toIsoDate(pp._updateTime || nowIso),
      })
    }
  }

  const notulens = readJson('firestore/institution_notulen.json') || []
  for (const n of notulens) {
    const school = resolveSchool(instMap, n.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const d = n.data || {}
    const docId = sanitizeDocId(`not_${n._id}`)
    if (b._seenBookIds.has(docId)) continue
    b._seenBookIds.add(docId)
    b.core.bookEntries.push({
      id: docId,
      bookType: 'notulen',
      tanggal: String(d.tgl || '').trim().slice(0, 10) || toIsoDate(n._createTime).slice(0, 10),
      kelas: 'Sekolah',
      judul: rebrandText(String(d.agenda || 'Notulen Rapat')),
      subjek: rebrandText(String(d.pimpinan || n.authorName || '')),
      kategori: rebrandText(String(d.jenis || 'Rapat Dewan Guru')),
      status: String(d.tempat || ''),
      detail: rebrandText(
        [d.tempat ? `Tempat: ${d.tempat}` : '', d.waktu ? `Waktu: ${d.waktu}` : '', d.pembahasan || '']
          .filter(Boolean)
          .join('\n'),
      ),
      tindakLanjut: rebrandText(String(d.keputusan || '')),
      npsn: school.npsn,
      isDummy: false,
      createdBy: String(n.createdBy || n.authorName || 'edumuria-import'),
      createdAt: toIsoDate(n._createTime || nowIso),
    })
  }

  // 8. Kaldik (institution_kaldik + kaldik_calon)
  const instKaldiks = readJson('firestore/institution_kaldik.json') || []
  for (const k of instKaldiks) {
    const school = resolveSchool(instMap, k.institutionId, k.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b._hasInstKaldik = true
    const items = Array.isArray(k.items) ? k.items : []
    items.forEach((it, idx) => {
      const awal = String(it.d || '').trim().slice(0, 10)
      const judul = rebrandText(String(it.n || '').trim())
      if (!awal || !judul) return
      const kKey = `${awal}|${judul.toLowerCase()}`
      if (b._seenKaldikKeys.has(kKey)) return
      b._seenKaldikKeys.add(kKey)
      const jenis = ['holiday', 'pts', 'sas', 'other'].includes(String(it.t))
        ? String(it.t)
        : 'other'
      b.core.kaldikEvents.push({
        id: sanitizeDocId(`kld_${school.npsn}_${awal}_${idx}`),
        awal,
        akhir: awal,
        judul,
        jenis,
        catatan: String(it.s || ''),
        npsn: school.npsn,
        isDummy: false,
        createdBy: String(k.updatedBy || 'edumuria-import'),
        createdAt: toIsoDate(k._createTime || nowIso),
      })
    })
  }

  const kaldikCalon = readJson('firestore/kaldik_calon.json') || []
  for (const kc of kaldikCalon) {
    const school = resolveSchool(instMap, kc.institutionId, kc.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    const items = Array.isArray(kc.items) ? kc.items : []
    items.forEach((it, idx) => {
      const awal = String(it.d || '').trim().slice(0, 10)
      const judul = rebrandText(String(it.n || '').trim())
      if (!awal || !judul) return
      const kKey = `${awal}|${judul.toLowerCase()}`
      if (b._seenKaldikKeys.has(kKey)) return
      b._seenKaldikKeys.add(kKey)
      const jenis = ['holiday', 'pts', 'sas', 'other'].includes(String(it.t))
        ? String(it.t)
        : 'other'
      b.core.kaldikEvents.push({
        id: sanitizeDocId(`kldc_${school.npsn}_${awal}_${idx}`),
        awal,
        akhir: awal,
        judul,
        jenis,
        catatan: `Usulan ${kc.ownerName || kc.createdBy || 'Guru'}`,
        npsn: school.npsn,
        isDummy: false,
        createdBy: String(kc.createdBy || 'edumuria-import'),
        createdAt: toIsoDate(kc._createTime || nowIso),
      })
    })
  }

  // 9. Announcements (rtdb_settings + principal_notifications)
  const settings = readJson('rtdb/rtdb_settings.json') || {}
  const globalQuote = settings.broadcast
    ? {
        id: 'ann_global_quote',
        judul: rebrandText(String(settings.broadcastTitle || 'Quote Hari Ini EduMuria')),
        isi: rebrandText(String(settings.broadcast).replace(/^"|"$/g, '')),
        kategori: 'Quote Hari Ini',
        pengirim: 'Super Admin EduMuria',
        targetScope: 'all',
        npsn: '',
        isDummy: false,
        createdBy: 'edumuria-import',
        createdAt: nowIso,
      }
    : null
  const globalBroadcast = settings.broadcastMessage
    ? {
        id: 'ann_global_broadcast',
        judul: rebrandText(String(settings.broadcastTitle || 'Informasi EduMuria')),
        isi: rebrandText(String(settings.broadcastMessage)),
        kategori: 'Pengumuman',
        pengirim: 'Super Admin EduMuria',
        targetScope: 'all',
        npsn: '',
        isDummy: false,
        createdBy: 'edumuria-import',
        createdAt: nowIso,
      }
    : null

  const pNotifs = readJson('firestore/principal_notifications.json') || []
  for (const n of pNotifs) {
    const school = resolveSchool(instMap, n.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.core.announcements.push({
      id: sanitizeDocId(`pnotif_${n._id}`),
      judul: rebrandText(String(n.title || n.notificationType || 'Notifikasi Sekolah')),
      isi: rebrandText(String(n.message || n.body || n.attentionLabel || '')),
      kategori: 'Pengumuman',
      pengirim: rebrandText(String(n.createdByName || 'Kepala Sekolah')),
      targetScope: 'school',
      targetValue: school.npsn,
      npsn: school.npsn,
      isDummy: false,
      createdBy: String(n.createdBy || 'edumuria-import'),
      createdAt: toIsoDate(n.createdAt || n._createTime || nowIso),
    })
  }

  // 10. Principal & School Archive Collections
  console.log('Memproses arsip Kepala Sekolah, Pengesahan (9.721), Supervisi, Kokurikuler, & Aktivitas...')
  const pengesahanList = readJson('firestore/pengesahan_dokumen.json') || []
  for (const p of pengesahanList) {
    const school = resolveSchool(instMap, p.institutionId, p.sekolah)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.pengesahanDokumen.push({
      id: sanitizeDocId(p._id),
      judul: rebrandText(String(p.judul || 'Dokumen')),
      subjudul: rebrandText(String(p.subjudul || '')),
      jenis: rebrandText(String(p.jenis || '')),
      kelas: String(p.kelas || ''),
      mapel: rebrandText(String(p.mapel || '')),
      semester: String(p.semester || ''),
      tahunAjaran: String(p.tahunAjaran || '2026/2027'),
      guruNama: rebrandText(String(p.guruNama || p.guruTtd?.nama || p.ownerUsername || '')),
      ownerUsername: String(p.ownerUsername || ''),
      status: String(p.status || ''),
      kode: String(p.kode || p.kodeGuru || ''),
      versi: Number(p.versi || 1),
      disahkanOleh: rebrandText(String(p.disahkanOleh || p.ksTtd?.nama || '')),
      disahkanPada: p.disahkanPada ? toIsoDate(p.disahkanPada) : '',
      diajukanPada: p.diajukanPada ? toIsoDate(p.diajukanPada) : toIsoDate(p._createTime),
      catatanRevisi: rebrandText(String(p.catatanRevisi || '')),
    })
  }

  const principalRecords = readJson('firestore/principal_records.json') || []
  for (const pr of principalRecords) {
    const school = resolveSchool(instMap, pr.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.principalRecords.push({
      id: sanitizeDocId(pr._id),
      entity: String(pr.entity || ''),
      createdBy: String(pr.createdBy || ''),
      createdByName: rebrandText(String(pr.createdByName || '')),
      createdAt: toIsoDate(pr.createdAt || pr._createTime),
      updatedAt: toIsoDate(pr.updatedAt || pr._updateTime),
      data: deepRebrand(pr.data, 15000),
    })
  }

  const supPrograms = readJson('firestore/supervision_programs.json') || []
  for (const sp of supPrograms) {
    const school = resolveSchool(instMap, sp.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.supervisionPrograms.push({
      id: sanitizeDocId(sp._id),
      academicYear: String(sp.academicYear || '2026/2027'),
      semesters: Array.isArray(sp.semesters) ? sp.semesters : [],
      documentDate: String(sp.documentDate || ''),
      supervisorName: rebrandText(String(sp.supervisorName || sp.createdByName || '')),
      supervisorNip: String(sp.supervisorNip || ''),
      place: rebrandText(String(sp.place || school.nama)),
      instruments: Array.isArray(sp.instruments) ? sp.instruments : [],
      teacherUsernames: Array.isArray(sp.teacherUsernames) ? sp.teacherUsernames : [],
      notes: rebrandText(String(sp.notes || '')),
      updatedAt: toIsoDate(sp.updatedAt || sp._updateTime),
    })
  }

  const supAssessments = readJson('firestore/supervision_assessments.json') || []
  for (const sa of supAssessments) {
    const school = resolveSchool(instMap, sa.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.supervisionAssessments.push({
      id: sanitizeDocId(sa._id),
      teacherName: rebrandText(String(sa.teacherName || '')),
      teacherUsername: String(sa.teacherUsername || ''),
      instrumentType: String(sa.instrumentType || ''),
      academicYear: String(sa.academicYear || '2026/2027'),
      status: String(sa.status || ''),
      predicate: String(sa.predicate || ''),
      earned: Number(sa.earned || 0),
      maximum: Number(sa.maximum || 0),
      percentage: Number(sa.percentage || 0),
      supervisorName: rebrandText(String(sa.createdByName || '')),
      generalNotes: rebrandText(String(sa.generalNotes || '')),
      teacherResponse: rebrandText(String(sa.teacherResponse || '')),
      adminRecommendation: rebrandText(String(sa.adminRecommendation || '')),
      sharedWithTeacher: Boolean(sa.sharedWithTeacher),
      completedAt: sa.completedAt ? toIsoDate(sa.completedAt) : toIsoDate(sa._updateTime),
    })
  }

  const cocurrPlans = readJson('firestore/school_cocurricular_plans.json') || []
  for (const cp of cocurrPlans) {
    const school = resolveSchool(instMap, cp.institutionId, cp.institution)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    b.archive.cocurricularPlans.push({
      id: sanitizeDocId(cp._id),
      className: normalizeClassLevel(cp.className || cp.classLevel),
      academicYear: String(cp.academicYear || '2026/2027'),
      updatedByName: rebrandText(String(cp.updatedByName || cp.updatedBy || '')),
      updatedAt: toIsoDate(cp.updatedAt || cp._updateTime),
      items: deepRebrand(Array.isArray(cp.items) ? cp.items : []),
    })
  }

  // 11. RTDB transfer_requests & admin_messages
  const rawTransfers = readJson('rtdb/rtdb_transfer_requests.json') || {}
  const allTransfers = []
  for (const [id, t] of Object.entries(rawTransfers)) {
    const school = resolveSchool(instMap, t?.institutionId, t?.institution)
    const cleaned = {
      id: sanitizeDocId(`trf_${id}`),
      ...deepRebrand(t),
      npsn: school?.npsn || '',
      namaSekolah: school?.nama || rebrandText(String(t?.institution || '')),
      createdAt: toIsoDate(t?.createdAt || nowIso),
    }
    allTransfers.push(cleaned)
    if (school) {
      getOrCreateSchoolBucket(buckets, school).archive.transferRequests.push(cleaned)
    }
  }

  const rawMsgs = readJson('rtdb/rtdb_admin_messages.json') || {}
  const allAdminMsgs = []
  for (const [id, m] of Object.entries(rawMsgs)) {
    const uname = String(m?.guru || '').trim()
    const instId = userInstByUsername.get(uname) || ''
    const school = instId ? resolveSchool(instMap, instId) : null
    const cleaned = {
      id: sanitizeDocId(`msg_${id}`),
      guru: uname,
      guruNama: userNameByUsername.get(uname) || uname,
      pesan: rebrandText(String(m?.pesan || '')),
      balasan: rebrandText(String(m?.balasan || '')),
      npsn: school?.npsn || '',
      namaSekolah: school?.nama || '',
      createdAt: toIsoDate(m?.timestamp || nowIso),
    }
    allAdminMsgs.push(cleaned)
    if (school) {
      getOrCreateSchoolBucket(buckets, school).archive.adminMessages.push(cleaned)
    }
  }

  // 12. rtdb_instances (daily_activity + aktivasi_guru)
  const rtdbInstDir = path.join(DATA_ROOT, 'rtdb_instances')
  if (fs.existsSync(rtdbInstDir)) {
    for (const instId of fs.readdirSync(rtdbInstDir)) {
      const school = resolveSchool(instMap, instId)
      if (!school) continue
      const b = getOrCreateSchoolBucket(buckets, school)

      const agPath = path.join(rtdbInstDir, instId, 'aktivasi_guru.json')
      if (fs.existsSync(agPath)) {
        const ag = JSON.parse(fs.readFileSync(agPath, 'utf8')) || {}
        b.archive.aktivasiGuru = Object.entries(ag).map(([uname, val]) => ({
          username: uname,
          ...(typeof val === 'object' && val ? deepRebrand(val) : { active: Boolean(val) }),
        }))
      }

      const daPath = path.join(rtdbInstDir, instId, 'daily_activity.json')
      if (fs.existsSync(daPath)) {
        const da = JSON.parse(fs.readFileSync(daPath, 'utf8')) || {}
        const dates = Object.keys(da).sort().reverse()
        const teacherMap = new Map()
        let totalRecords = 0
        const recentDays = []
        for (const dateStr of dates) {
          const perUser = da[dateStr] || {}
          const dayEntries = []
          for (const [uname, rec] of Object.entries(perUser)) {
            if (!rec || typeof rec !== 'object') continue
            totalRecords++
            const prev = teacherMap.get(uname) || {
              username: uname,
              fullName: rebrandText(String(rec.fullName || userNameByUsername.get(uname) || uname)),
              activeDays: 0,
              attendanceFilledDays: 0,
              lastDate: dateStr,
              lastActivity: rebrandText(String(rec.activityLabel || '')),
            }
            prev.activeDays++
            if (rec.attendanceFilled) prev.attendanceFilledDays++
            teacherMap.set(uname, prev)
            if (recentDays.length < 45) {
              dayEntries.push({
                username: uname,
                fullName: prev.fullName,
                activityLabel: rebrandText(String(rec.activityLabel || '')),
                attendanceFilled: Boolean(rec.attendanceFilled),
                hadir: Number(rec.hadir || 0),
                sakit: Number(rec.sakit || 0),
                izin: Number(rec.izin || 0),
                alpa: Number(rec.alpa || 0),
              })
            }
          }
          if (recentDays.length < 45 && dayEntries.length > 0) {
            recentDays.push({ date: dateStr, entries: dayEntries })
          }
        }
        b.archive.dailyActivity = {
          totalRecords,
          totalDays: dates.length,
          byTeacher: Array.from(teacherMap.values()).sort((a, b2) => b2.activeDays - a.activeDays),
          recentDays,
        }
      }
    }
  }

  // 13. Inline modul_konten (5 docs) + complete modul_index/{npsn}.json
  console.log('Memproses modul_konten (24.480) & 5 modul inline...')
  const moduls = readJson('firestore/modul_konten.json') || []
  const inlineUploadJobs = []
  const modulIndexBySafeNpsn = new Map()
  const MISSING_SOURCE_FILE =
    'modul_konten/sd-5-cranggang/2026-2027/2Xh7LvjbwOMz4gif0lV9E1TsX132/sd-5-cranggang__2026-2027__kelas-5__siti5cranggang__rpm__rpm-siti5cranggang-1795588029528.bin'

  for (const m of moduls) {
    const school = resolveSchool(instMap, m.institutionId)
    if (!school) continue
    const b = getOrCreateSchoolBucket(buckets, school)
    let storagePath = String(m.storagePath || '').trim()

    if (!storagePath && m.data) {
      const yearSlug = String(m.academicYear || '2026/2027').replace(/\//g, '-')
      const ownerUid = sanitizeDocId(m.ownerUid || 'legacy')
      storagePath = `modul_konten/${m.institutionId}/${yearSlug}/${ownerUid}/${m._id}.bin`
      const gzBuf = Buffer.from(String(m.data), 'base64')
      inlineUploadJobs.push({
        key: storagePath,
        contentType: 'application/gzip',
        buffer: gzBuf,
      })
    }

    if (!storagePath || storagePath === MISSING_SOURCE_FILE) continue

    const kind = m.kind === 'soal' || String(m._id || '').includes('__soal__') ? 'soal' : 'rpm'
    if (kind === 'soal') b.core.moduleCounts.soal++
    else b.core.moduleCounts.rpm++

    const entry = {
      id: sanitizeDocId(m._id),
      kind,
      title: rebrandText(String(m.title || (kind === 'soal' ? 'Bank Soal' : 'Modul Ajar'))),
      mapel: rebrandText(String(m.mapel || 'Umum')),
      kelas: String(m.className || m.classId || 'Kelas 1').trim(),
      academicYear: String(m.academicYear || '2026/2027'),
      academicDate: String(m.academicDate || ''),
      createdBy: String(m.createdBy || ''),
      updatedAt: String(m.updatedAt || m._updateTime || ''),
      storagePath,
      bytes: Number(m.bytes || m.size || 0),
    }
    if (!modulIndexBySafeNpsn.has(b.safeNpsn)) {
      modulIndexBySafeNpsn.set(b.safeNpsn, { npsn: school.npsn, items: [] })
    }
    modulIndexBySafeNpsn.get(b.safeNpsn).items.push(entry)
  }

  // Finalize school bundles & build global summary
  const schoolUploadJobs = []
  const schoolSummaries = []
  const totals = {
    schools: 0,
    students: 0,
    schedules: 0,
    attendance: 0,
    journals: 0,
    bookEntries: 0,
    bookByType: {},
    grades: 0,
    formativeGrades: 0,
    kaldikEvents: 0,
    announcements: 0,
    rpm: 0,
    soal: 0,
    pengesahan: 0,
    principalRecords: 0,
    supervisionPrograms: 0,
    supervisionAssessments: 0,
    cocurricularPlans: 0,
    dailyActivityRecords: 0,
    aktivasiGuru: 0,
    coreBytesGz: 0,
    archiveBytesGz: 0,
  }

  for (const b of buckets.values()) {
    b.core.attendance = Array.from(b._attendanceMap.values()).sort((x, y) =>
      y.tanggal.localeCompare(x.tanggal),
    )
    b.core.grades = Array.from(b._gradeMap.values())
    b.core.formativeGrades = Array.from(b._formativeMap.values())
    b.core.journals.sort((x, y) => y.tanggal.localeCompare(x.tanggal))
    b.core.bookEntries.sort((x, y) => y.tanggal.localeCompare(x.tanggal))
    b.core.kaldikEvents.sort((x, y) => x.awal.localeCompare(y.awal))
    b.archive.pengesahanDokumen.sort((x, y) =>
      String(y.diajukanPada).localeCompare(String(x.diajukanPada)),
    )

    const coreGz = zlib.gzipSync(Buffer.from(JSON.stringify(b.core), 'utf8'), { level: 6 })
    const archiveGz = zlib.gzipSync(Buffer.from(JSON.stringify(b.archive), 'utf8'), { level: 6 })

    schoolUploadJobs.push({
      key: `school_data/${b.safeNpsn}.json.gz`,
      contentType: 'application/gzip',
      buffer: coreGz,
    })
    schoolUploadJobs.push({
      key: `school_data/${b.safeNpsn}_archive.json.gz`,
      contentType: 'application/gzip',
      buffer: archiveGz,
    })

    totals.schools++
    totals.students += b.core.students.length
    totals.schedules += b.core.schedules.length
    totals.attendance += b.core.attendance.length
    totals.journals += b.core.journals.length
    totals.bookEntries += b.core.bookEntries.length
    for (const be of b.core.bookEntries) {
      totals.bookByType[be.bookType] = (totals.bookByType[be.bookType] || 0) + 1
    }
    totals.grades += b.core.grades.length
    totals.formativeGrades += b.core.formativeGrades.length
    totals.kaldikEvents += b.core.kaldikEvents.length
    totals.announcements += b.core.announcements.length
    totals.rpm += b.core.moduleCounts.rpm
    totals.soal += b.core.moduleCounts.soal
    totals.pengesahan += b.archive.pengesahanDokumen.length
    totals.principalRecords += b.archive.principalRecords.length
    totals.supervisionPrograms += b.archive.supervisionPrograms.length
    totals.supervisionAssessments += b.archive.supervisionAssessments.length
    totals.cocurricularPlans += b.archive.cocurricularPlans.length
    totals.dailyActivityRecords += b.archive.dailyActivity.totalRecords
    totals.aktivasiGuru += b.archive.aktivasiGuru.length
    totals.coreBytesGz += coreGz.length
    totals.archiveBytesGz += archiveGz.length

    schoolSummaries.push({
      npsn: b.npsn,
      nama: b.school.nama,
      kabupaten: b.school.kabupaten || '',
      kecamatan: b.school.kecamatan || '',
      hasLogo: Boolean(b.core.institution?.hasLogo),
      counts: {
        students: b.core.students.length,
        activeStudents: b.core.students.filter((s) => s.status === 'Aktif').length,
        schedules: b.core.schedules.length,
        attendance: b.core.attendance.length,
        journals: b.core.journals.length,
        bookEntries: b.core.bookEntries.length,
        grades: b.core.grades.length,
        formativeGrades: b.core.formativeGrades.length,
        kaldikEvents: b.core.kaldikEvents.length,
        rpm: b.core.moduleCounts.rpm,
        soal: b.core.moduleCounts.soal,
        pengesahan: b.archive.pengesahanDokumen.length,
        supervision: b.archive.supervisionAssessments.length,
        principalRecords: b.archive.principalRecords.length,
        cocurricular: b.archive.cocurricularPlans.length,
        dailyActivityRecords: b.archive.dailyActivity.totalRecords,
      },
    })
  }

  // Global summary bundle
  const globalPayload = {
    version: 1,
    generatedAt: nowIso,
    totals,
    globalQuote,
    globalBroadcast,
    systemStats: deepRebrand(readJson('rtdb/rtdb_system_stats.json') || {}),
    appConfig: deepRebrand(readJson('firestore/app_config.json') || []),
    academicCurriculumVersions: deepRebrand(
      readJson('firestore/academic_curriculum_versions.json') || [],
    ),
    academicReferenceVersions: deepRebrand(
      readJson('firestore/academic_reference_versions.json') || [],
    ),
    academicReferenceScopes: deepRebrand(
      readJson('firestore/academic_reference_scopes.json') || [],
    ),
    academicCurriculumAudit: deepRebrand(
      readJson('firestore/academic_curriculum_audit.json') || [],
    ),
    academicReferenceAudit: deepRebrand(
      readJson('firestore/academic_reference_audit.json') || [],
    ),
    transferRequests: allTransfers,
    adminMessages: allAdminMsgs,
    schools: schoolSummaries.sort((a, b2) => a.nama.localeCompare(b2.nama, 'id')),
  }
  const globalGz = zlib.gzipSync(Buffer.from(JSON.stringify(globalPayload), 'utf8'), { level: 6 })
  schoolUploadJobs.push({
    key: 'school_data/_global.json.gz',
    contentType: 'application/gzip',
    buffer: globalGz,
  })

  // Modul index jobs
  const modulIndexJobs = []
  if (!SKIP_INDEX) {
    for (const [safeNpsn, entry] of modulIndexBySafeNpsn.entries()) {
      entry.items.sort((a, b2) => String(b2.updatedAt).localeCompare(String(a.updatedAt)))
      modulIndexJobs.push({
        key: `modul_index/${safeNpsn}.json`,
        contentType: 'application/json; charset=utf-8',
        buffer: Buffer.from(
          JSON.stringify({ npsn: entry.npsn, count: entry.items.length, items: entry.items }),
          'utf8',
        ),
      })
    }
  }

  // Rebrand leak check on global payload + sample school bundle
  const globalCheckStr = JSON.stringify(globalPayload)
  const brandLeaks = (globalCheckStr.match(/edunexa/gi) || []).length

  console.log(
    JSON.stringify(
      {
        mode: APPLY ? 'APPLY (LIVE UPLOAD KE R2)' : 'DRY-RUN (NO UPLOADS)',
        transport: USE_S3 ? 'S3 SigV4' : `Cloudflare REST API (Paced ${MAX_RPS} req/s)`,
        bucket: BUCKET,
        totals: {
          ...totals,
          coreMB: Number((totals.coreBytesGz / 1024 / 1024).toFixed(2)),
          archiveMB: Number((totals.archiveBytesGz / 1024 / 1024).toFixed(2)),
          globalKB: Number((globalGz.length / 1024).toFixed(1)),
        },
        uploadCounts: {
          inlineModuls: inlineUploadJobs.length,
          schoolDataBundles: schoolUploadJobs.length,
          modulIndexes: modulIndexJobs.length,
          totalObjects: inlineUploadJobs.length + schoolUploadJobs.length + modulIndexJobs.length,
        },
        globalBrandLeaksFound: brandLeaks,
      },
      null,
      2,
    ),
  )

  if (!APPLY) {
    console.log('\nDry-run selesai. Jalankan dengan --apply untuk mengunggah ke Cloudflare R2.')
    return
  }

  if (!USE_S3) {
    currentToken = readWranglerOAuthToken()
  }

  const allJobs = [...inlineUploadJobs, ...modulIndexJobs, ...schoolUploadJobs]
  let uploaded = 0
  let failed = 0
  const start = Date.now()

  await runPool(allJobs, CONCURRENCY, async (job) => {
    try {
      await putR2Object(job.key, job.buffer, job.contentType)
      uploaded++
      if (uploaded % 50 === 0 || uploaded === allJobs.length) {
        const sec = Math.max(1, Math.round((Date.now() - start) / 1000))
        console.log(
          `[R2] uploaded=${uploaded}/${allJobs.length} failed=${failed} (${(uploaded / sec).toFixed(1)} obj/s)`,
        )
      }
    } catch (err) {
      failed++
      console.error(`[R2] GAGAL ${job.key}:`, err.message)
    }
  })

  console.log(`Selesai upload R2! uploaded=${uploaded}, failed=${failed}`)
  if (failed > 0) process.exit(1)
}

main().catch((err) => {
  console.error('ERROR:', err.message)
  process.exit(1)
})
