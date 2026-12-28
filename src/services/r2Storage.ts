import { auth } from '../lib/firebase'
import type {
  ClassBookEntry,
  ClassSchedule,
  FormativeGradeRecord,
} from '../types/books'
import type {
  AnnouncementItem,
  AttendanceRecord,
  CustomKaldikEvent,
  GradeRecord,
  TeachingJournal,
} from '../types/muria'
import type { Student } from '../types/student'

export function getSchoolLogoUrl(npsn: string): string {
  const clean = npsn.trim().replace(/[^a-zA-Z0-9_-]+/g, '_')
  if (!clean) return ''
  return `/api/storage/school_logos/${encodeURIComponent(clean)}.png`
}

export interface R2ModuleIndexItem {
  id: string
  kind: 'rpm' | 'soal'
  title: string
  mapel: string
  kelas: string
  academicYear: string
  academicDate: string
  createdBy: string
  updatedAt: string
  storagePath: string
  bytes: number
}

export interface R2SchoolModuleIndex {
  npsn: string
  count: number
  items: R2ModuleIndexItem[]
}

export interface UnpackedModulePayload {
  v?: number
  kind?: 'rpm' | 'soal'
  record?: Record<string, unknown>
  viewHtml?: string
}

export interface LegacyInstitutionInfo {
  npsn: string
  sourceInstitutionId?: string
  nama: string
  bentuk?: string
  status?: string
  kabupaten?: string
  kecamatan?: string
  desa?: string
  kodePos?: string
  alamat?: string
  emailSekolah?: string
  namaDinas?: string
  hasLogo?: boolean
  logoUrl?: string
  verifiedByPrincipal?: boolean
  classCount?: number
  classes?: Record<string, unknown>
}

export interface SchoolLegacyCoreBundle {
  version: number
  generatedAt: string
  npsn: string
  institution: LegacyInstitutionInfo | null
  students: Array<Omit<Student, 'createdAt' | 'updatedAt'> & { createdAt?: string; updatedAt?: string }>
  schedules: Array<Omit<ClassSchedule, 'createdAt'> & { createdAt?: string }>
  attendance: Array<Omit<AttendanceRecord, 'updatedAt'> & { updatedAt?: string }>
  journals: Array<Omit<TeachingJournal, 'createdAt'> & { createdAt?: string }>
  bookEntries: Array<Omit<ClassBookEntry, 'createdAt'> & { createdAt?: string }>
  grades: Array<Omit<GradeRecord, 'updatedAt'> & { updatedAt?: string }>
  formativeGrades: Array<Omit<FormativeGradeRecord, 'updatedAt'> & { updatedAt?: string }>
  kaldikEvents: Array<Omit<CustomKaldikEvent, 'createdAt'> & { createdAt?: string }>
  announcements: Array<Omit<AnnouncementItem, 'createdAt'> & { createdAt?: string }>
  moduleCounts: { rpm: number; soal: number }
}

export interface LegacyPengesahanItem {
  id: string
  judul: string
  subjudul?: string
  jenis?: string
  kelas?: string
  mapel?: string
  semester?: string
  tahunAjaran?: string
  guruNama?: string
  ownerUsername?: string
  status?: string
  kode?: string
  versi?: number
  disahkanOleh?: string
  disahkanPada?: string
  diajukanPada?: string
  catatanRevisi?: string
}

export interface LegacyPrincipalRecordItem {
  id: string
  entity: string
  createdBy?: string
  createdByName?: string
  createdAt?: string
  updatedAt?: string
  data?: unknown
}

export interface LegacySupervisionProgram {
  id: string
  academicYear?: string
  semesters?: string[]
  documentDate?: string
  supervisorName?: string
  supervisorNip?: string
  place?: string
  instruments?: string[]
  teacherUsernames?: string[]
  notes?: string
  updatedAt?: string
}

export interface LegacySupervisionAssessment {
  id: string
  teacherName?: string
  teacherUsername?: string
  instrumentType?: string
  academicYear?: string
  status?: string
  predicate?: string
  earned?: number
  maximum?: number
  percentage?: number
  supervisorName?: string
  generalNotes?: string
  teacherResponse?: string
  adminRecommendation?: string
  sharedWithTeacher?: boolean
  completedAt?: string
}

export interface LegacyCocurricularPlan {
  id: string
  className?: string
  academicYear?: string
  updatedByName?: string
  updatedAt?: string
  items?: Array<{
    theme?: string
    activity?: string
    dimensions?: string[]
    targetJpTahunan?: number
  }>
}

export interface LegacyDailyActivitySummary {
  totalRecords: number
  totalDays: number
  byTeacher: Array<{
    username: string
    fullName: string
    activeDays: number
    attendanceFilledDays: number
    lastDate: string
    lastActivity: string
  }>
  recentDays: Array<{
    date: string
    entries: Array<{
      username: string
      fullName: string
      activityLabel: string
      attendanceFilled: boolean
      hadir: number
      sakit: number
      izin: number
      alpa: number
    }>
  }>
}

export interface LegacyMemberItem {
  username: string
  fullName: string
  role: string
  active: boolean
  className?: string
  nip?: string
  academicYear?: string
}

export interface LegacyTransferRequest {
  id: string
  type?: string
  status?: string
  fullName?: string
  namaSekolah?: string
  npsn?: string
  requestedBy?: string
  dari?: { kelasDisplay?: string; institution?: string }
  ke?: { kelasDisplay?: string; institution?: string }
  createdAt?: string
}

export interface LegacyAdminMessage {
  id: string
  guru?: string
  guruNama?: string
  pesan?: string
  balasan?: string
  npsn?: string
  namaSekolah?: string
  createdAt?: string
}

export interface SchoolLegacyArchiveBundle {
  version: number
  generatedAt: string
  npsn: string
  institution: LegacyInstitutionInfo | null
  members: LegacyMemberItem[]
  aktivasiGuru: Array<Record<string, unknown>>
  pengesahanDokumen: LegacyPengesahanItem[]
  principalRecords: LegacyPrincipalRecordItem[]
  supervisionPrograms: LegacySupervisionProgram[]
  supervisionAssessments: LegacySupervisionAssessment[]
  cocurricularPlans: LegacyCocurricularPlan[]
  schoolAssets: Array<Record<string, unknown>>
  dailyActivity: LegacyDailyActivitySummary
  transferRequests: LegacyTransferRequest[]
  adminMessages: LegacyAdminMessage[]
}

export interface GlobalLegacySummaryBundle {
  version: number
  generatedAt: string
  totals: {
    schools: number
    students: number
    schedules: number
    attendance: number
    journals: number
    bookEntries: number
    bookByType: Record<string, number>
    grades: number
    formativeGrades: number
    kaldikEvents: number
    announcements: number
    rpm: number
    soal: number
    pengesahan: number
    principalRecords: number
    supervisionPrograms: number
    supervisionAssessments: number
    cocurricularPlans: number
    dailyActivityRecords: number
    aktivasiGuru: number
  }
  globalQuote: (Omit<AnnouncementItem, 'createdAt'> & { createdAt?: string }) | null
  globalBroadcast: (Omit<AnnouncementItem, 'createdAt'> & { createdAt?: string }) | null
  systemStats: Record<string, unknown>
  transferRequests: LegacyTransferRequest[]
  adminMessages: LegacyAdminMessage[]
  schools: Array<{
    npsn: string
    nama: string
    kabupaten: string
    kecamatan: string
    hasLogo: boolean
    counts: {
      students: number
      activeStudents: number
      schedules: number
      attendance: number
      journals: number
      bookEntries: number
      grades: number
      formativeGrades: number
      kaldikEvents: number
      rpm: number
      soal: number
      pengesahan: number
      supervision: number
      principalRecords: number
      cocurricular: number
      dailyActivityRecords: number
    }
  }>
}

const BLOCKED_ARCHIVE_TAGS = /<\/?(?:script|iframe|object|embed|link|meta|base|style)\b[^>]*>/gi
const PAIRED_ARCHIVE_TAGS = /<(script|iframe|object|style)\b[\s\S]*?<\/\1>/gi
const UNCLOSED_STYLE_TAG = /<style\b[^>]*>[\s\S]*$/gi
const EVENT_HANDLER_ATTR =
  /(?:\s|\/)on[a-z][\w:-]*\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi
const URL_ATTR =
  /\s(?:href|src|xlink:href|formaction|action)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi
const STYLE_ATTR = /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi

function stripUntilStable(html: string, pattern: RegExp): string {
  let prev = ''
  let out = html
  while (out !== prev) {
    prev = out
    out = out.replace(pattern, '')
  }
  return out
}

function decodeArchiveEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_, dec: string) => String.fromCharCode(Number(dec)))
    .replace(/&colon;/gi, ':')
    .replace(/&tab;|&newline;/gi, '')
}

function compactUrlToken(value: string): string {
  let out = ''
  for (const ch of value) {
    if (ch.charCodeAt(0) < 32 || ch.trim() === '') continue
    out += ch
  }
  return out.toLowerCase()
}

function neutralizeDangerousUrls(html: string): string {
  return html.replace(URL_ATTR, (full, quoted: string, single: string, bare: string) => {
    const raw = quoted ?? single ?? bare ?? ''
    const decoded = compactUrlToken(decodeArchiveEntities(raw))
    if (/^(javascript|vbscript):/.test(decoded) || decoded.startsWith('data:text/html')) return ''
    return full
  })
}

function isDangerousCss(value: string): boolean {
  const decoded = compactUrlToken(decodeArchiveEntities(value))
  return (
    /expression\s*\(/.test(decoded) ||
    /(?:javascript|vbscript)\s*:/.test(decoded) ||
    /url\s*\(\s*['"]?\s*(?:javascript|vbscript)\s*:/.test(decoded) ||
    /url\s*\(\s*['"]?\s*data\s*:\s*text\/html/.test(decoded) ||
    /-moz-binding/.test(decoded) ||
    /behavior\s*:/.test(decoded) ||
    /@import/.test(decoded)
  )
}

function neutralizeDangerousCss(html: string): string {
  return html.replace(STYLE_ATTR, (full, quoted: string, single: string, bare: string) => {
    const raw = quoted ?? single ?? bare ?? ''
    return isDangerousCss(raw) ? '' : full
  })
}

export function sanitizeRebrandHtml(html: string): string {
  let out = stripUntilStable(html, PAIRED_ARCHIVE_TAGS)
  out = stripUntilStable(out, UNCLOSED_STYLE_TAG)
  out = stripUntilStable(out, BLOCKED_ARCHIVE_TAGS)
  out = stripUntilStable(out, EVENT_HANDLER_ATTR)
  out = neutralizeDangerousUrls(out)
  out = neutralizeDangerousCss(out)
  return out
    .replace(/EDUNEXA/g, 'EDUMURIA')
    .replace(/EduNexa/g, 'EduMuria')
    .replace(/Edunexa/g, 'EduMuria')
    .replace(/edunexa/g, 'edumuria')
    .replace(/edunexa/gi, 'EduMuria')
    .replace(/MuriaEdu/g, 'EduMuria')
    .replace(/MURIAEDU/g, 'EDUMURIA')
    .replace(/muriaedu/g, 'edumuria')
}

function safeKeySegment(npsn: string): string {
  return npsn
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120)
}

const coreBundleCache = new Map<string, Promise<SchoolLegacyCoreBundle | null>>()
const archiveBundleCache = new Map<string, Promise<SchoolLegacyArchiveBundle | null>>()
let globalSummaryCache: Promise<GlobalLegacySummaryBundle | null> | null = null

export function clearLegacyBundleCaches(): void {
  coreBundleCache.clear()
  archiveBundleCache.clear()
  globalSummaryCache = null
}

async function fetchAuthedJson<T>(url: string): Promise<T | null> {
  const user = auth?.currentUser
  if (!user) return null
  const idToken = await user.getIdToken()
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Gagal memuat data arsip (${res.status}).`)
  return (await res.json()) as T
}

export function fetchSchoolLegacyData(npsn: string): Promise<SchoolLegacyCoreBundle | null> {
  const clean = safeKeySegment(npsn)
  if (!clean) return Promise.resolve(null)
  const existing = coreBundleCache.get(clean)
  if (existing) return existing
  const promise = fetchAuthedJson<SchoolLegacyCoreBundle>(
    `/api/storage/school_data/${encodeURIComponent(clean)}.json.gz?unpack=1`,
  ).catch(() => {
    coreBundleCache.delete(clean)
    return null
  })
  coreBundleCache.set(clean, promise)
  return promise
}

export function fetchSchoolLegacyArchive(npsn: string): Promise<SchoolLegacyArchiveBundle | null> {
  const clean = safeKeySegment(npsn)
  if (!clean) return Promise.resolve(null)
  const existing = archiveBundleCache.get(clean)
  if (existing) return existing
  const promise = fetchAuthedJson<SchoolLegacyArchiveBundle>(
    `/api/storage/school_data/${encodeURIComponent(clean)}_archive.json.gz?unpack=1`,
  ).catch(() => {
    archiveBundleCache.delete(clean)
    return null
  })
  archiveBundleCache.set(clean, promise)
  return promise
}

export function fetchGlobalLegacySummary(): Promise<GlobalLegacySummaryBundle | null> {
  if (globalSummaryCache) return globalSummaryCache
  globalSummaryCache = fetchAuthedJson<GlobalLegacySummaryBundle>(
    `/api/storage/school_data/_global.json.gz?unpack=1`,
  ).catch(() => {
    globalSummaryCache = null
    return null
  })
  return globalSummaryCache
}

export async function fetchSchoolModuleIndex(npsn: string): Promise<R2ModuleIndexItem[]> {
  const cleanNpsn = safeKeySegment(npsn)
  if (!cleanNpsn) return []
  const data = await fetchAuthedJson<R2SchoolModuleIndex>(
    `/api/storage/modul_index/${encodeURIComponent(cleanNpsn)}.json`,
  )
  return Array.isArray(data?.items) ? data.items : []
}

export async function fetchModuleFromR2(storagePath: string, npsn: string): Promise<UnpackedModulePayload> {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk terlebih dahulu untuk membuka modul.')
  const idToken = await user.getIdToken()
  const cleanPath = storagePath.replace(/^\/+/, '')
  const res = await fetch(`/api/storage/${cleanPath}?unpack=1&npsn=${encodeURIComponent(npsn)}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  if (!res.ok) {
    throw new Error(`Gagal memuat konten modul dari R2 (${res.status}).`)
  }
  return (await res.json()) as UnpackedModulePayload
}

export async function uploadAssetToR2(
  objectPath: string,
  data: Blob | ArrayBuffer,
  contentType = 'application/octet-stream',
): Promise<{ key: string; bytes: number }> {
  const user = auth?.currentUser
  if (!user) throw new Error('Silakan masuk terlebih dahulu.')
  const idToken = await user.getIdToken()
  const cleanPath = objectPath.replace(/^\/+/, '')
  const res = await fetch(`/api/storage/${cleanPath}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': contentType,
    },
    body: data,
  })
  if (!res.ok) {
    throw new Error(`Gagal mengunggah aset ke R2 (${res.status}).`)
  }
  return (await res.json()) as { key: string; bytes: number }
}
